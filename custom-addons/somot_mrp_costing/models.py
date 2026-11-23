from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo
from odoo import fields, models
from odoo.exceptions import UserError


class Warehouse(models.Model):
    _inherit='stock.warehouse'

    def _is_production_consumption(self,move):
        return bool(move.raw_material_production_id) or super()._is_production_consumption(move)

    def _production_consumption_flags(self,move,as_of):
        flags=super()._production_consumption_flags(move,as_of)
        mo=move.raw_material_production_id
        if mo:
            ended=fields.Datetime.context_timestamp(mo.with_context(tz='Asia/Manila'),mo.date_finished).date() if mo.date_finished else None
            if mo.state!='done' or not ended or ended>as_of:flags.add('Unfinished manufacturing WIP requires review')
        return flags

    def _manufacturing_receipt_values(self,moves,as_of,stack):
        values=super()._manufacturing_receipt_values(moves,as_of,stack)
        locations=set(self.env['stock.location'].search([('id','child_of',self.view_location_id.id),('usage','=','internal')]).ids)
        production_moves=moves.filtered(lambda m:m.production_id and m.location_dest_id.id in locations and m.location_id.usage=='production')
        for mo in production_moves.production_id:
            incoming=production_moves.filtered(lambda m:m.production_id==mo)
            flags=set();sources=set();total=0
            if mo.id in stack:
                flags.add('Cyclic manufacturing cost chain requires review')
            if mo.state!='done':flags.add('Unfinished manufacturing valuation requires review')
            outputs=mo.move_finished_ids.filtered(lambda m:m.state=='done' and m.quantity>0)
            if any(m.product_id!=mo.product_id for m in outputs):flags.add('Manufacturing by-product cost allocation requires review')
            if mo.workorder_ids or mo.extra_cost:flags.add('Production overhead capitalization requires review')
            if not mo.move_raw_ids.filtered(lambda m:m.state=='done' and m.quantity>0):flags.add('Missing actual manufacturing consumption')
            if not flags:
                for raw in mo.move_raw_ids.filtered(lambda m:m.state=='done' and m.quantity>0):
                    if raw.location_id.id not in locations:
                        flags.add('Cross-warehouse component valuation requires review');break
                    day=fields.Datetime.context_timestamp(raw.with_context(tz='Asia/Manila'),raw.date).date()
                    info=self._historical_cogs(day,raw.product_id,_cutoff=raw.date,_stack=tuple(stack)+(mo.id,))[raw.product_id.id]
                    flags.update(info['issues']);sources.update(info['bill_ids'])
                    if info['unit_cost'] is None or info['status']=='missing':
                        flags.add('Missing reviewed component cost: %s' % raw.product_id.display_name);break
                    qty=raw.product_uom._compute_quantity(raw.quantity,raw.product_id.uom_id,round=False)
                    total+=qty*info['unit_cost']
            severe=any('review' in flag.lower() or 'Missing' in flag or 'without' in flag for flag in flags)
            quantity=sum(m.product_uom._compute_quantity(m.quantity,m.product_id.uom_id,round=False) for m in outputs if m.product_id==mo.product_id)
            cost=total/quantity if quantity>0 and not severe else None
            for move in incoming:values[move.id]=(cost,set(flags),sorted(sources))
        return values

class Closing(models.Model):
    _inherit='somot.inventory.closing'

    def action_close(self):
        for closing in self:
            closing._finance();closing.check_access('write')
            cutoff=datetime.combine(closing.date+timedelta(days=1),time.min,tzinfo=ZoneInfo('Asia/Manila')).astimezone(ZoneInfo('UTC')).replace(tzinfo=None)
            # The current closing supports raw + finished stock, not an invented WIP value.
            productions=self.env['mrp.production'].search([('company_id','=',closing.company_id.id),('state','!=','draft'),('picking_type_id.warehouse_id','=',closing.warehouse_id.id),('date_start','<',cutoff)])
            for mo in productions:
                used=mo.move_raw_ids.filtered(lambda m:m.state=='done' or (m.picked and m.quantity>0))
                if not used:continue
                ended=fields.Datetime.context_timestamp(mo.with_context(tz='Asia/Manila'),mo.date_finished).date() if mo.date_finished else None
                if mo.state!='done' or not ended or ended>closing.date:
                    raise UserError('Manufacturing %s may contain work in progress at month-end. Finish/reconcile it or prepare a reviewed WIP accounting treatment before closing inventory.' % mo.name)
            if closing.kind=='monthly':
                goods=closing.line_ids.product_id
                info=closing.warehouse_id._historical_cogs(closing.date,goods,{l.product_id.id:l.quantity for l in closing.line_ids})
                missing=[p.display_name for p in goods if any('manufactur' in x.lower() or 'component cost' in x.lower() or 'Production overhead' in x for x in info[p.id]['issues'])]
                pending=[p.display_name for p in goods if p in productions.move_finished_ids.product_id and info[p.id]['status']=='pending_bill']
                if pending:raise UserError('Material bills are still pending for manufactured goods: %s. Post/reconcile the bills or prepare a reviewed accrual before final inventory closing.' % ', '.join(pending[:8]))
                if missing:raise UserError('Review manufacturing costs before closing inventory: %s' % ', '.join(missing[:8]))
        return super().action_close()
