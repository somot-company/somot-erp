from odoo import _, api, fields, models, Command
from odoo.exceptions import AccessError, UserError
from odoo.addons.somot_cwh_employee_paid.purchase import cwh

_LINK = object()


class Purchase(models.Model):
    _inherit = "purchase.order"

    somot_dispatch_sale_id = fields.Many2one("sale.order", copy=False, readonly=True,
                                             ondelete="restrict", string="CWH dispatch")
    _one_dispatch = models.Constraint("UNIQUE(somot_dispatch_sale_id)", "This CWH order already has a branch PO.")

    @api.model_create_multi
    def create(self, vals_list):
        if self.env.context.get("somot_dispatch_token") is not _LINK and (
                self.env.context.get("default_somot_dispatch_sale_id")
                or any(v.get("somot_dispatch_sale_id") for v in vals_list)):
            raise AccessError(_("Only CWH confirmation can link a dispatch."))
        return super().create(vals_list)

    def write(self, vals):
        if "somot_dispatch_sale_id" in vals:
            raise AccessError(_("Dispatch links cannot be changed."))
        return super().write(vals)

    def _inter_company_create_sale_order(self, dest_company):
        self.ensure_one()
        sale = self.sudo().somot_dispatch_sale_id
        if not sale:
            return super()._inter_company_create_sale_order(dest_company)
        if (sale.auto_purchase_order_id != self or sale.company_id != dest_company
                or sale._dispatch_branch() != self.company_id or sale.state != "sale"):
            raise UserError(_("Check the existing CWH sale link before confirming."))
        return sale


class Sale(models.Model):
    _inherit = "sale.order"

    def _dispatch_branch(self):
        self.ensure_one()
        companies = self.env["res.company"].sudo()
        if not cwh(self.company_id):
            return companies
        return companies.search([("parent_id.name", "=", "So Mot - Restaurants"),
                                 ("partner_id", "=", self.partner_id.id)])

    def action_confirm(self):
        pending = self.filtered(lambda s: s.state in ("draft", "sent"))
        result = super().action_confirm()
        for sale in pending.sudo().filtered(lambda s: s.state == "sale" and cwh(s.company_id)):
            if sale._dispatch_branch():
                po = sale._ensure_branch_purchase()
                if not po.somot_dispatch_sale_id:
                    sale._dispatch_notice(shipped=False)
        return result

    def _action_cancel(self):
        # OCA calls action_cancel again from PO cancellation. Only process live SOs.
        linked = self.sudo().filtered(lambda s: s.state == "sale" and cwh(s.company_id)
                                      and s.auto_purchase_order_id.somot_dispatch_sale_id == s)
        for sale in linked:
            po = sale.auto_purchase_order_id
            if (sale.picking_ids | po.picking_ids).filtered(lambda p: p.state == "done"):
                raise UserError(_("Goods have moved for %s. Review returns before cancellation.", sale.name))
        result = super()._action_cancel()
        for sale in linked:
            po = sale.auto_purchase_order_id.with_company(sale.auto_purchase_order_id.company_id)
            po.button_cancel()
            prefix = "CWH [%s] " % sale.name
            po.picking_ids.activity_ids.filtered(lambda a: (a.summary or "").startswith(prefix)).unlink()
        return result

    def _ensure_branch_purchase(self):
        self.ensure_one()
        branch = self._dispatch_branch()
        if len(branch) != 1 or not self.env.su:
            raise UserError(_("Expected one CWH sale to a restaurant branch."))
        self.env.cr.execute("SELECT id FROM sale_order WHERE id=%s FOR UPDATE", [self.id])
        self.invalidate_recordset(["auto_purchase_order_id", "state"])
        if self.state != "sale":
            raise UserError(_("The sale is not confirmed."))
        vendor = self.company_id.partner_id
        model = self.env["purchase.order"].with_context(
            {}, allowed_company_ids=[branch.id], somot_dispatch_token=_LINK,
            mail_create_nosubscribe=True, mail_notify_force_send=False,
            mail_activity_quick_update=True).with_company(branch)
        existing = self.auto_purchase_order_id
        if existing:
            if existing.somot_dispatch_sale_id and existing.somot_dispatch_sale_id != self:
                raise UserError(_("This PO already belongs to another dispatch."))
            if (existing.company_id != branch or existing.partner_id.commercial_partner_id != vendor.commercial_partner_id
                    or existing.state not in ("purchase", "done")):
                raise UserError(_("Review the linked branch PO. No additional PO was created."))
            return existing
        if self.somot_from_request_id or self.order_line.auto_purchase_line_id or model.search_count([
                "|", ("somot_dispatch_sale_id", "=", self.id), "&", "&", "&",
                ("company_id", "=", branch.id), ("partner_id", "=", vendor.id),
                ("state", "!=", "cancel"), "|", ("origin", "=", self.name), ("partner_ref", "=", self.name)]):
            raise UserError(_("A possible branch purchase already exists for %s. Review its link.", self.name))
        wh = model.env["stock.warehouse"].search([("company_id", "=", branch.id)])
        if len(wh) != 1 or not wh.in_type_id:
            raise UserError(_("Check the receiving warehouse for %s.", branch.name))
        lines = self.order_line.filtered(lambda l: not l.display_type)
        commands = []
        for line in lines:
            if (line.is_downpayment or line.product_uom_qty <= 0 or line.price_total != line.price_subtotal or
                    line.product_id.company_id or line.product_id.type != "consu"):
                raise UserError(_("Check shared goods, positive quantities and tax-free prices for %s.", line.name))
            commands.append(Command.create(dict(product_id=line.product_id.id,
                name=line.name, product_qty=line.product_uom_qty, product_uom_id=line.product_uom_id.id,
                price_unit=line.price_unit * (1 - line.discount / 100), discount=0,
                date_planned=self.commitment_date or self.date_order, tax_ids=[Command.clear()])))
        po = model.create(dict(company_id=branch.id, partner_id=vendor.id, currency_id=self.currency_id.id,
            origin=self.name, partner_ref=self.name, picking_type_id=wh.in_type_id.id, date_order=self.date_order,
            somot_dispatch_sale_id=self.id, order_line=commands))
        if not lines or len(lines) != len(po.order_line):
            raise UserError(_("Check the dispatch lines."))
        for sl, pl in zip(lines, po.order_line):
            if (sl.product_id != pl.product_id or sl.product_uom_id != pl.product_uom_id
                    or sl.product_uom_id.compare(sl.product_uom_qty, pl.product_qty)
                    or self.currency_id.compare_amounts(sl.price_total, pl.price_total)):
                raise UserError(_("Branch quantity or amount differs for %s.", sl.name))
            sl.write({"auto_purchase_line_id": pl.id})
        self.write({"auto_purchase_order_id": po.id})
        po.button_confirm()
        receipts = po.picking_ids.filtered(lambda p: p.picking_type_code == "incoming" and p.state != "cancel")
        if (po.state not in ("purchase", "done") or not receipts or po.currency_id != self.currency_id
                or self.currency_id.compare_amounts(po.amount_total, self.amount_total)):
            raise UserError(_("Check branch approval, receipt and order totals."))
        self.message_post(body=_("Branch purchase %s created.", po.name), subtype_xmlid="mail.mt_note")
        self._dispatch_notice(shipped=bool(self.picking_ids.filtered(
            lambda p: p.picking_type_code == "outgoing" and p.state == "done")))
        return po

    def _dispatch_notice(self, shipped):
        self.ensure_one()
        po = self.auto_purchase_order_id
        if not po or po.company_id != self._dispatch_branch():
            return
        receipts = po.picking_ids.filtered(lambda p: p.picking_type_code == "incoming"
                                          and p.state not in ("done", "cancel"))
        for receipt in receipts:
            receipt = receipt.with_company(po.company_id).with_context(mail_activity_quick_update=True,
                mail_create_nosubscribe=True, mail_notify_force_send=False)
            prefix = "CWH [%s] " % self.name
            summary = prefix + (_("Dispatched · check received quantities") if shipped else _("Order confirmed"))
            receipt.message_post(body=summary, subtype_xmlid="mail.mt_note")
            users = self.env["res.users"].search([("company_ids", "in", po.company_id.ids), ("share", "=", False)])
            for user in users:
                target = receipt.with_user(user).with_context(allowed_company_ids=po.company_id.ids)
                if not target.has_access("read") or not target.env.user.has_group("stock.group_stock_user"):
                    continue
                tasks = receipt.activity_ids.filtered(lambda a: a.user_id == user and (a.summary or "").startswith(prefix))
                if tasks:
                    tasks.write({"summary": summary})
                else:
                    receipt.activity_schedule("mail.mail_activity_data_todo", user_id=user.id, summary=summary)
                user._bus_send("simple_notification", {"title": po.company_id.name, "message": summary + " · " + receipt.name,
                                                       "type": "info", "sticky": False})


class Picking(models.Model):
    _inherit = "stock.picking"

    def _action_done(self):
        pending = self.filtered(lambda p: p.state != "done")
        result = super()._action_done()
        for picking in pending.sudo().filtered(lambda p: p.state == "done"):
            if picking.picking_type_code == "outgoing" and cwh(picking.company_id) and picking.sale_id:
                picking.sale_id._dispatch_notice(shipped=True)
            if picking.picking_type_code == "incoming":
                for po in picking.move_ids.purchase_line_id.order_id:
                    sale = po.intercompany_sale_order_id
                    if sale and cwh(sale.company_id):
                        prefix = "CWH [%s] " % sale.name
                        picking.activity_ids.filtered(lambda a: (a.summary or "").startswith(prefix)).action_done()
                        if picking.backorder_ids.filtered(lambda p: p.state not in ("cancel", "done")):
                            sale._dispatch_notice(shipped=True)
        return result
