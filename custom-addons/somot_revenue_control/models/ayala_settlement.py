import json
from odoo import api, fields, models
from odoo.exceptions import UserError
from ..firebase_sales import is_ayala_dinein


class AyalaDay(models.Model):
    _inherit='somot.revenue.day'
    ayala_transfer_details_loaded=fields.Boolean(readonly=True,copy=False,string='Ayala transfer file imported')
    ayala_split_pending=fields.Boolean(compute='_compute_ayala_split_pending')

    @api.depends('firebase_source_ids.channel','firebase_source_ids.source_json','ayala_transfer_details_loaded')
    def _compute_ayala_split_pending(self):
        for day in self:
            day.ayala_split_pending=bool(day._ayala_dinein_source()) and not day.ayala_transfer_details_loaded

    @api.depends('expectation_ids.control_state','expectation_ids.amount_confirmed','is_sample','ayala_split_pending')
    def _compute_source_progress(self):
        super()._compute_source_progress()
        for day in self:
            if day.ayala_split_pending:day.accounting_ready=False

    def _ayala_dinein_source(self):
        self.ensure_one()
        return self.firebase_source_ids.filtered(lambda s:s.channel=='dinein' and is_ayala_dinein(json.loads(s.source_json or '{}')))

    def _sync_ayala_payment_split(self):
        for day in self.sorted('id'):
            self.env.cr.execute('SELECT id FROM somot_revenue_day WHERE id=%s FOR UPDATE',[day.id])
            day.invalidate_recordset()
            source=day._ayala_dinein_source()
            if not source:continue
            # Recognize details imported before this split feature (or before sales sync).
            if not day.ayala_transfer_details_loaded and day.receipt_ids and all(r.source_kind=='ayala' for r in day.receipt_ids):
                day.ayala_transfer_details_loaded=True
            if not day.ayala_transfer_details_loaded:continue
            if len(source)!=1 or source.state!='imported':raise UserError('Resolve the Ayala sales source before updating payment totals.')
            net=day.currency_id.round(source.payout)
            transfers=day.currency_id.round(sum(day.receipt_ids.mapped('amount')))
            cash=day.currency_id.round(net-transfers)
            if transfers<0 or cash<0:raise UserError('Ayala transfer details exceed Net Settlement or contain a negative total. Check the branch/date/file; cash cannot be negative.')
            current=day.expectation_ids.filtered(lambda e:e.channel in ('cash','bank_transfer','card'))
            targets={'cash':cash,'bank_transfer':transfers}
            unchanged=len(current)==2 and all(e.channel in targets and abs(e.expected_amount-targets[e.channel])<.005 for e in current)
            if unchanged:continue
            if day.account_move_id or current.filtered(lambda e:e.amount_confirmed or e.reviewed):
                raise UserError('Ayala payment totals are reviewed or accounted. Reset the payment review/amounts before importing changed details.')
            if self.env['somot.revenue.match.line'].search_count(['|',('expectation_id','in',current.ids),('receipt_id','in',day.receipt_ids.ids)]):
                raise UserError('Ayala has bank allocations. Review/unlink them before changing the payment split.')
            for channel,amount in targets.items():
                item=current.filtered(lambda e:e.channel==channel)
                values={'gross_amount':amount,'deduction_amount':0,'expected_amount':amount,'final_amount':amount}
                if item:item.write(values)
                else:self.env['somot.revenue.expectation'].create(dict(values,day_id=day.id,channel=channel))
            current.filtered(lambda e:e.channel=='card').unlink()
            day._sync_review_state()


class AyalaSource(models.Model):
    _inherit='somot.revenue.firebase.source'
    def action_import(self):
        result=super().action_import()
        self.day_id._sync_ayala_payment_split()
        return result


class AyalaReceipt(models.Model):
    _inherit='somot.revenue.receipt'
    @api.model_create_multi
    def create(self,values_list):
        records=super().create(values_list)
        records.day_id._sync_ayala_payment_split()
        return records

    def write(self,values):
        days=self.day_id
        result=super().write(values)
        if {'amount','day_id','date','branch_id'} & values.keys():(days|self.day_id)._sync_ayala_payment_split()
        return result

    def unlink(self):
        days=self.day_id
        result=super().unlink()
        days._sync_ayala_payment_split()
        return result
