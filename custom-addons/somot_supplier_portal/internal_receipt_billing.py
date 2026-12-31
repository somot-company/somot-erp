from odoo import api, models, Command, _
from odoo.exceptions import UserError
from odoo.tools.float_utils import float_compare


class Purchase(models.Model):
    _inherit = 'purchase.order'

    def _somot_post_received_internal_bill(self):
        """Called privately from a validated incoming receipt, never from portal RPC."""
        self.ensure_one()
        sale = self.intercompany_sale_order_id
        if not sale or not sale.company_id.somot_pnl_analytic_id:
            return
        if sale.company_id.root_id == self.company_id.root_id:
            return
        if sale.company_id.partner_id.commercial_partner_id != self.partner_id.commercial_partner_id:
            return
        self.env.cr.execute('SELECT id FROM purchase_order WHERE id=%s FOR UPDATE', [self.id])
        sale = sale.with_company(sale.company_id)
        commands = []
        precision = self.env['decimal.precision'].precision_get('Product Unit')
        # Existing drafts count as invoiced. Post only drafts fully covered by receipts.
        drafts = sale.invoice_ids.filtered(lambda m: m.move_type == 'out_invoice' and m.state == 'draft')
        for draft in drafts:
            for line in draft.invoice_line_ids.filtered(lambda l: l.display_type == 'product'):
                sl = line.sale_line_ids
                if len(sl) != 1 or not sl.auto_purchase_line_id:
                    raise UserError(_('Review the existing CWH draft invoice before automatic billing.'))
                pl = sl.auto_purchase_line_id
                received = pl.product_uom_id._compute_quantity(pl.qty_received, sl.product_uom_id)
                if float_compare(sl.qty_invoiced, received, precision_digits=precision) > 0:
                    raise UserError(_('The CWH draft invoice exceeds quantities received by the branch. Review it before posting.'))
        for pl in self.order_line.filtered(lambda l: not l.display_type):
            sl = pl.intercompany_sale_line_id
            if not sl:
                raise UserError(_('An order line is missing its OCA sales-order link.'))
            received = pl.product_uom_id._compute_quantity(pl.qty_received, sl.product_uom_id)
            quantity = received - sl.qty_invoiced
            if float_compare(quantity, 0, precision_digits=precision) > 0:
                commands.extend(Command.create(v) for v in sl._prepare_invoice_lines_vals_list(quantity=quantity))
        if commands:
            vals = sale._prepare_invoice()
            vals['invoice_line_ids'] = commands
            drafts |= self.env['account.move'].with_company(sale.company_id).create(vals)
        for invoice in drafts:
            invoice.action_post()
        invoices = sale.invoice_ids.filtered(lambda m: m.move_type == 'out_invoice' and m.state == 'posted')
        bills = self.env['account.move'].search([('auto_invoice_id', 'in', invoices.ids), ('company_id', '=', self.company_id.id), ('move_type', '=', 'in_invoice')])
        for bill in bills.filtered(lambda m: m.state == 'draft'):
            bill.with_company(self.company_id).action_post()
        if invoices and not bills:
            raise UserError(_('OCA did not generate the branch vendor bill. Check intercompany invoicing settings.'))
        self.write(self._private_values({'somot_auto_bill_status': 'ready', 'somot_auto_bill_error': False}))


class Move(models.Model):
    _inherit = 'account.move'

    def _post(self, soft=True):
        for move in self:
            # Internal counterpart allocation follows the owning branch, not the seller.
            source = move.auto_invoice_id
            internal = source and source.company_id.root_id != move.company_id.root_id
            if internal and move.move_type in ('in_invoice', 'in_refund'):
                analytic = move.company_id.somot_pnl_analytic_id
                if analytic:
                    plan_accounts = set(self.env['account.analytic.account'].search([('plan_id', '=', analytic.plan_id.id)]).ids)
                    for line in move.invoice_line_ids.filtered(lambda l: l.display_type == 'product'):
                        distribution = {}
                        for key, percent in (line.analytic_distribution or {}).items():
                            remaining = [part for part in key.split(',') if int(part) not in plan_accounts]
                            if remaining:
                                distribution[','.join(remaining)] = percent
                        distribution[str(analytic.id)] = 100
                        if distribution != line.analytic_distribution:
                            line.analytic_distribution = distribution
        return super()._post(soft=soft)


class Picking(models.Model):
    _inherit = 'stock.picking'

    def _action_done(self):
        incoming = self.filtered(lambda p: p.state != 'done' and p.picking_type_id.code == 'incoming')
        result = super()._action_done()
        for order in incoming.filtered(lambda p: p.state == 'done').move_ids.purchase_line_id.order_id:
            if not order.sudo().intercompany_sale_order_id:
                continue
            elevated = order.sudo().with_company(order.company_id)
            try:
                with self.env.cr.savepoint():
                    elevated._somot_post_received_internal_bill()
            except UserError as error:
                elevated.write(elevated._private_values({'somot_auto_bill_status': 'error', 'somot_auto_bill_error': str(error)[:2000]}))
                elevated.message_post(body=_('Receipt completed; automatic internal billing needs attention: %s', str(error)))
        return result

    # The existing retry control also retries internal receipt accounting.


class RetryPurchase(models.Model):
    _inherit = 'purchase.order'

    def action_retry_supplier_draft_bill(self):
        result = super().action_retry_supplier_draft_bill()
        for order in self:
            if order.sudo().intercompany_sale_order_id:
                order.check_access('write')
                order.sudo().with_company(order.company_id)._somot_post_received_internal_bill()
        return result


class InternalSaleOrderLine(models.Model):
    _inherit = 'sale.order.line'

    def _somot_linked_branch_po_line(self):
        self.ensure_one()
        pl = self.sudo().auto_purchase_line_id
        if not pl:
            return pl
        po = pl.order_id
        order = self.order_id
        if (order.company_id.somot_pnl_analytic_id
                and order.company_id.root_id != po.company_id.root_id
                and order.company_id.partner_id.commercial_partner_id == po.partner_id.commercial_partner_id):
            return pl
        return self.env['purchase.order.line']

    @api.depends('auto_purchase_line_id.qty_received')
    def _compute_qty_to_invoice(self):
        super()._compute_qty_to_invoice()
        precision = self.env['decimal.precision'].precision_get('Product Unit')
        for line in self:
            if line.state != 'sale' or line.display_type:
                continue
            pl = line._somot_linked_branch_po_line()
            if not pl:
                continue
            received = pl.product_uom_id._compute_quantity(pl.qty_received, line.product_uom_id)
            qty = received - line.qty_invoiced
            line.qty_to_invoice = qty if float_compare(qty, 0.0, precision_digits=precision) > 0 else 0.0


class InternalSaleOrder(models.Model):
    _inherit = 'sale.order'

    def _is_somot_cwh_branch_sale(self):
        self.ensure_one()
        po = self.sudo().auto_purchase_order_id
        if not po or not self.company_id.somot_pnl_analytic_id:
            return False
        return (
            self.company_id.root_id != po.company_id.root_id
            and self.company_id.partner_id.commercial_partner_id == po.partner_id.commercial_partner_id
        )

    def _get_invoiceable_lines(self, final=False):
        lines = super()._get_invoiceable_lines(final=final)
        precision = self.env['decimal.precision'].precision_get('Product Unit')
        keep = self.env['sale.order.line']
        for line in lines:
            pl = line._somot_linked_branch_po_line()
            if pl:
                received = pl.product_uom_id._compute_quantity(pl.qty_received, line.product_uom_id)
                if float_compare(received - line.qty_invoiced, 0.0, precision_digits=precision) <= 0:
                    continue
            keep |= line
        return keep

    def _create_invoices(self, grouped=False, final=False, date=None):
        cwh_orders = self.filtered(lambda o: o._is_somot_cwh_branch_sale())
        if cwh_orders:
            cwh_orders.order_line.invalidate_recordset(['qty_invoiced', 'qty_to_invoice'])
            cwh_orders.order_line._compute_qty_invoiced()
            cwh_orders.order_line._compute_qty_to_invoice()
            if not cwh_orders._get_invoiceable_lines(final=final):
                raise UserError(_('There is nothing left to invoice. All quantities received by the branch have already been billed.'))
        return super()._create_invoices(grouped=grouped, final=final, date=date)
