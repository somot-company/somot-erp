from odoo import _, models
from odoo.exceptions import AccessError, UserError


class AccountMove(models.Model):
    _inherit = "account.move"

    def action_somot_bulk_reset_draft(self):
        if not self.env.user.has_group("account.group_account_user"):
            raise AccessError(_("Accounting access is required."))
        self.check_access("write")
        if any(move.move_type != "entry" for move in self):
            raise UserError(_("Select Journal Entries only, excluding bills and invoices."))
        candidates = self.filtered(lambda move: move.state in ("posted", "cancel"))
        # Native checks retain company scope, lock dates, protected journals,
        # reconciliation and the guards supplied by other installed modules.
        with self.env.cr.savepoint():
            if candidates:
                candidates.button_draft()
        return {"type": "ir.actions.client", "tag": "reload"}
