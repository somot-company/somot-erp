from collections import defaultdict
from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo
from odoo import api, fields, models
from odoo.exceptions import UserError
from odoo.addons.somot_revenue_control.models.pnl_config import COGS


class Warehouse(models.Model):
    _inherit='stock.warehouse'

    def _receipt_cost_values(self,moves,as_of,posted_only=False):
        """Allocate posted bill quantities to received quantities, then provisional PO cost.
        Never use a selling pricelist or today's standard_price for historical costing.
        """
        self.ensure_one();result={};company=self.company_id
        lines=moves.purchase_line_id
        for pl in lines:
            receipts=self.env['stock.move'].search([('purchase_line_id','=',pl.id),('state','=','done'),('origin_returned_move_id','=',False)],order='date,id')
            receipts=receipts.filtered(lambda x:x.location_dest_id.usage=='internal' and fields.Datetime.context_timestamp(x.with_context(tz='Asia/Manila'),x.picking_id.date_done or x.date).date()<=as_of)
            bills=pl.invoice_lines.filtered(lambda l:l.move_id.state=='posted' and l.display_type=='product')
            if posted_only:
                receipts = receipts.filtered(lambda move:
                    move.company_id == company
                    and move.product_id == pl.product_id
                    and move.location_id.usage == 'supplier'
                    and move.product_uom._has_common_reference(move.product_id.uom_id)
                ).sorted(lambda move: (move.picking_id.date_done or move.date, move.id))
                bills = bills.filtered(lambda line:
                    line.company_id == company and line.move_id.date <= as_of
                    and (line.move_id.invoice_date or line.move_id.date) <= as_of
                    and line.product_id == pl.product_id
                    and line.product_uom_id
                    and line.product_uom_id._has_common_reference(line.product_id.uom_id)
                )
            nonrecoverable=bills.move_id.line_ids.filtered(lambda l:l.tax_line_id and l.account_id.account_type in ('expense','expense_direct_cost'))
            if nonrecoverable:
                for move in receipts:result[move.id]=(None,{'Nonrecoverable tax requires inventory cost allocation review'},[])
                continue
            if bills.filtered(lambda l:l.move_id.move_type=='in_refund'):
                for move in receipts:result[move.id]=(None,{'Credit note requires receipt-cost review'},[])
                continue
            chunks=[]
            for bill in bills.filtered(lambda l:l.move_id.move_type=='in_invoice').sorted(lambda l:(l.move_id.date,l.id)):
                qty=bill.product_uom_id._compute_quantity(bill.quantity,bill.product_id.uom_id,round=False)
                if qty<=0:continue
                amount=bill.currency_id._convert(bill.price_subtotal,company.currency_id,company,bill.move_id.date,round=not posted_only)
                chunks.append([qty,amount/qty,bill.move_id.id])
            if any(chunk[1]<0 for chunk in chunks) or len({round(chunk[1],6) for chunk in chunks})>1:
                for move in receipts:result[move.id]=(None,{'Multiple bill prices on one PO line: receipt allocation requires review'},[])
                continue
            if not posted_only:
                purchase_price=pl.price_unit*(1-(pl.discount if 'discount' in pl._fields else 0)/100)
                purchase_price=pl.product_uom_id._compute_price(purchase_price,pl.product_id.uom_id)
            index=0
            for move in receipts:
                qty=move.product_uom._compute_quantity(move.quantity,move.product_id.uom_id,round=False)
                remaining=qty;value=0;issues=set();sources=[]
                while remaining>0.000001 and index<len(chunks):
                    chunk=chunks[index];take=min(remaining,chunk[0]);value+=take*chunk[1];remaining-=take;chunk[0]-=take;sources.append(chunk[2])
                    if chunk[0]<0.000001:index+=1
                if remaining>0.000001:
                    if posted_only:
                        issues.add('Missing purchase cost')
                    else:
                        provisional=pl.currency_id._convert(purchase_price,company.currency_id,company,fields.Datetime.context_timestamp(move.with_context(tz='Asia/Manila'),move.picking_id.date_done or move.date).date())
                        if provisional<=0:issues.add('Missing purchase cost')
                        else:value+=remaining*provisional;issues.add('Pending vendor bill: PO price used')
                result[move.id]=(value/qty if qty>0 and 'Missing purchase cost' not in issues else None,issues,list(set(sources)))
        return result

    def _latest_billed_receipt_costs(self, as_of, products):
        self.ensure_one()
        utc_end = datetime.combine(
            as_of + timedelta(days=1), time.min, tzinfo=ZoneInfo('Asia/Manila'),
        ).astimezone(ZoneInfo('UTC')).replace(tzinfo=None)
        moves = self.env['stock.move'].search([
            ('company_id', '=', self.company_id.id),
            ('product_id', 'in', products.ids),
            ('purchase_line_id', '!=', False),
            ('origin_returned_move_id', '=', False),
            ('state', '=', 'done'),
            ('location_id.usage', '=', 'supplier'),
            ('location_dest_id.usage', '=', 'internal'),
            ('location_dest_id', 'child_of', self.view_location_id.id),
            '|', ('picking_id.date_done', '<', utc_end),
            '&', ('picking_id.date_done', '=', False), ('date', '<', utc_end),
        ])
        prices = self._receipt_cost_values(moves, as_of, posted_only=True)
        latest = {}
        for move in moves.sorted(lambda row: (row.picking_id.date_done or row.date, row.id), reverse=True):
            cost, issues, bills = prices.get(move.id, (None, (), ()))
            if cost and cost > 0 and not issues and bills:
                latest.setdefault(move.product_id.id, cost)
        return latest

    def _manufacturing_receipt_values(self,moves,as_of,stack):
        return {}

    def _is_production_consumption(self,move):
        return False

    def _production_consumption_flags(self,move,as_of):
        return set()

    def _historical_cogs(self,as_of,products,overrides=None,_cutoff=None,_stack=()):
        """Replay from a reviewed valuation. Counts are end-of-day observations.
        Receipt/issue events occur before that day's last submitted count.
        Returns and transfers are explicitly flagged for review.
        """
        self.ensure_one();self.check_access('read');as_of=fields.Date.to_date(as_of);overrides=overrides or {}
        baseline=self.env['somot.inventory.closing'].search([('warehouse_id','=',self.id),('valuation_type','=','cogs'),('state','=','posted'),('date','<',as_of)],order='date desc,id desc',limit=1)
        if baseline.move_id and baseline.move_id.state!='posted':baseline=self.env['somot.inventory.closing']
        start=baseline.date if baseline else None
        utc_end=datetime.combine(as_of+timedelta(days=1),time.min,tzinfo=ZoneInfo('Asia/Manila')).astimezone(ZoneInfo('UTC')).replace(tzinfo=None)
        if _cutoff:utc_end=min(utc_end,fields.Datetime.to_datetime(_cutoff))
        domain=[('state','=','done'),('product_id','in',products.ids),('date','<',utc_end),'|',('location_id','child_of',self.view_location_id.id),('location_dest_id','child_of',self.view_location_id.id)]
        moves=self.env['stock.move'].search(domain,order='date,id')
        prices=self._receipt_cost_values(moves,as_of)
        prices.update(self._manufacturing_receipt_values(moves,as_of,_stack))
        locations=set(self.env['stock.location'].search([('id','child_of',self.view_location_id.id),('usage','=','internal')]).ids)
        events=defaultdict(list)
        for move in moves:
            day=fields.Datetime.context_timestamp(move.with_context(tz='Asia/Manila'),move.picking_id.date_done or move.date).date()
            if start and day<=start:continue
            incoming=move.location_dest_id.id in locations;outgoing=move.location_id.id in locations
            if incoming==outgoing:continue
            events[move.product_id.id].append((day,0,move.id,'in' if incoming else 'out',move))
        counts=self.env['somot.inventory.line'].search([('sheet_id.warehouse_id','=',self.id),('sheet_id.state','=','submitted'),('sheet_id.date','<=',as_of),('product_id','in',products.ids),('counted','=',True)],order='id')
        latest={}
        for count in counts:
            if start and count.sheet_id.date<=start:continue
            if _cutoff and count.sheet_id.date>=as_of:continue
            key=(count.product_id.id,count.sheet_id.date)
            old=latest.get(key)
            if not old or (count.sheet_id.submitted_at,count.id)>(old.sheet_id.submitted_at,old.id):latest[key]=count
        for (pid,day),count in latest.items():events[pid].append((day,1,count.id,'count',count.count_qty))
        for pid,quantity in overrides.items():
            events[pid]=[e for e in events[pid] if not(e[0]==as_of and e[3]=='count')]
            events[pid].append((as_of,2,0,'count',quantity))
        initial={l.product_id.id:l for l in baseline.line_ids}
        result={}
        for product in products:
            base=initial.get(product.id);qty=base.quantity if base else None;value=base.value if base else None
            previous_date=start if base else None;previous_value=value;received=0;out_cost=0;issues=set();interval_issues=set();usage=None;usage_start=None;usage_end=None;begin_value=None;ending_value=None;net_receipts=None;sources=set()
            if not base:issues.add('Missing reviewed opening inventory')
            for day,_,__,kind,obj in sorted(events[product.id],key=lambda x:x[:3]):
                if kind in ('in','out'):
                    amount=obj.product_uom._compute_quantity(obj.quantity,product.uom_id,round=False)
                    if kind=='in':
                        cost,flags,bill_ids=prices.get(obj.id,(None,{'Receipt without matched purchase cost'},[]))
                        interval_issues.update(flags);sources.update(bill_ids)
                        if obj.origin_returned_move_id:interval_issues.add('Returned stock requires cost review')
                        if qty is not None:qty+=amount
                        if value is not None and cost is not None:value+=amount*cost;received+=amount*cost
                        else:value=None
                    else:
                        avg=value/qty if value is not None and qty and qty>0 else None
                        interval_issues.update(self._production_consumption_flags(obj,as_of))
                        if obj.origin_returned_move_id:interval_issues.add('Supplier return requires credit/cost review')
                        if avg is not None:
                            value-=amount*avg
                            if not self._is_production_consumption(obj):out_cost+=amount*avg
                        elif amount:value=None
                        if qty is not None:
                            qty-=amount
                            if qty<-.000001:interval_issues.add('Negative stock: historical cost requires review');value=None
                else:
                    actual=obj
                    avg=value/qty if value is not None and qty and qty>0 else (0 if qty==0 and actual==0 and value==0 else None)
                    usage_start=previous_date;usage_end=day;begin_value=previous_value;net_receipts=received
                    if avg is not None and qty is not None and actual<=qty+0.000001:
                        usage=out_cost+(qty-actual)*avg;ending_value=actual*avg
                    else:
                        usage=None;ending_value=None
                        if qty is not None and actual>qty+.000001:interval_issues.add('Count exceeds available quantity: review missing receipts/count correction')
                    if previous_date is None:usage=None
                    issues.update(interval_issues)
                    value=ending_value;qty=actual;previous_date=day;previous_value=value;received=0;out_cost=0;interval_issues=set()
            issues.update(interval_issues)
            avg=value/qty if value is not None and qty and qty>0 else (0 if qty==0 and value==0 else None)
            if usage_end!=as_of:usage=None
            severe=any('review' in x.lower() or 'Missing' in x or 'without' in x for x in issues)
            result[product.id]={'unit_cost':avg,'value':value,'quantity':qty,'estimated_cogs':None if severe else usage,'period_from':str(usage_start+timedelta(days=1)) if usage_start else None,'period_to':str(usage_end) if usage_end else None,'beginning_value':begin_value,'ending_value':ending_value,'net_receipts':net_receipts,'issues':sorted(issues),'bill_ids':sorted(sources),'status':'missing' if severe or avg is None else ('pending_bill' if issues else 'estimated')}
        return result

class Sheet(models.Model):
    _inherit='somot.inventory.sheet'
    @api.model
    def get_workspace(self,sheet_id=False):
        data=super().get_workspace(sheet_id)
        if not data.get('sheet'):return data
        sheet=self.browse(data['sheet']['id'])
        finance=self.env.su or self.env.user.has_group('account.group_account_user')
        if not finance:return data
        products=sheet.line_ids.product_id.filtered(lambda p:p.categ_id.somot_pnl_cost_category in COGS)
        overrides={l.product_id.id:l.count_qty for l in sheet.line_ids if l.counted and l.product_id in products}
        costs=sheet.warehouse_id._historical_cogs(sheet.date,products,overrides)
        data['sheet']['cost_preview']=True
        for row in data['sheet']['lines']:
            row['historical_cost']=costs.get(row['product_id'])
        return data

    def action_refresh_historical_costs(self):
        self.ensure_one();self.check_access('write')
        closing=self._workspace_closing()
        if not closing:raise UserError('Historical cost suggestions apply to a monthly valuation. Daily estimates refresh when the worksheet reloads.')
        if closing.valuation_type == 'supplies':
            raise UserError('Enter reviewed operating supplies costs. Historical COGS suggestions apply only to COGS.')
        if self._lines_with_changed_units():
            raise UserError('Refresh the COGS list and resolve changed units before refreshing costs.')
        closing._finance();closing._lock()
        costs=self.warehouse_id._historical_cogs(self.date,closing.line_ids.product_id,{l.product_id.id:l.count_qty for l in self.line_ids if l.counted})
        for line in closing.line_ids:
            info=costs.get(line.product_id.id,{})
            if info.get('unit_cost') is not None and info.get('status')!='missing':
                line._set_suggested_cost(info['unit_cost'], 'historical')
        closing.write({'reviewed':False})
        closing.message_post(body='Historical weighted-average cost suggestions refreshed from posted bills / pending PO receipts. Review all costs and missing-data warnings before closing.')
        return True


class Report(models.TransientModel):
    _inherit='somot.pnl.report'
    def _operational_cogs_context(self,scope,issues,notes):
        result=super()._operational_cogs_context(scope,issues,notes)
        if self.date_from!=self.date_to:return result
        consolidation_pending=bool(self.consolidate and len(scope.root_id)>1)
        if consolidation_pending:
            issues.add('Daily unit COGS is estimated; consolidated COGS/profit are unavailable until internal stock margin and transfers are reviewed.')
        matrix={code:{} for code in COGS};beginning={};ending={};details=[]
        for unit in scope:
            totals={code:0 for code in COGS};missing=set();first=0;last=0;coverage=True;missing_count=0
            warehouses=self.env['stock.warehouse'].search([('company_id','=',unit.id)])
            products=self.env['product.product'].search([('active','=',True),('type','=','consu'),('company_id','in',[False,unit.id]),('categ_id.somot_pnl_cost_category','in',COGS)])
            for wh in warehouses:
                costs=wh._historical_cogs(self.date_to,products)
                for product in products:
                    info=costs[product.id];category=product.categ_id.somot_pnl_cost_category
                    if info['estimated_cogs'] is None or info['period_from']!=str(self.date_from) or info['period_to']!=str(self.date_to):
                        missing.add(category);coverage=False;missing_count+=1;continue
                    amount=-unit.currency_id.round(info['estimated_cogs']);totals[category]+=amount
                    first-=info['beginning_value'];last+=info['ending_value']
                    if info['issues']:issues.add('%s: PO costs are provisional until vendor bills are posted.' % unit.name)
                    if amount:details.append({'unit_id':unit.id,'category':category,'amount':amount,'origin':'inventory_estimate','label':'%s / %s / %s / bills %s' % (wh.name,product.display_name,self.date_to,info['bill_ids'])})
            for code in COGS:matrix[code][unit.id]=None if code in missing else totals[code]
            beginning[unit.id]=first if coverage else None;ending[unit.id]=last if coverage else None
            if missing_count:issues.add('%s: %s product/warehouse observations lack reviewed opening cost or consecutive daily counts. Missing costs are not zero.' % (unit.name,missing_count))
        issues.add('Estimated daily COGS is operational consumption, including unexplained count variance. It is not an additional ledger expense.')
        notes.add('Single-day unit report: purchase expenses are replaced by historical weighted-average consumption estimates, never added again. Week/month reports continue using posted accounting and reviewed inventory closings.')
        notes.add('Counts are end-of-day observations in Asia/Manila. Daily estimates use currently known posted bills linked to historical receipts, including late bills. They can be recalculated; approved monthly valuation values remain unchanged.')
        return {'matrix':matrix,'inventory':{'inventory_beginning':beginning,'inventory_ending':ending},'details':details,'consolidation_pending':consolidation_pending}

class ReportLine(models.TransientModel):
    _inherit='somot.pnl.report.line'
    origin=fields.Selection(selection_add=[('inventory_estimate','Estimated Inventory COGS')],ondelete={'inventory_estimate':'cascade'})
