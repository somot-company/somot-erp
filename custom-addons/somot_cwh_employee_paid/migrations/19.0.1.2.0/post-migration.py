from odoo import api, SUPERUSER_ID


def migrate(cr, version):
    # Preserve the old full-personal meaning for already reviewed/settled history.
    # New/unsubmitted records use the new company-fund default. No journals change.
    cr.execute("""
        UPDATE purchase_order po SET cwh_payment_source='employee'
        WHERE po.cwh_employee_paid AND (
            EXISTS (SELECT 1 FROM somot_cwh_claim c WHERE c.order_id=po.id)
            OR EXISTS (SELECT 1 FROM somot_petty_batch b WHERE b.id=po.cwh_batch_id
                       AND b.state NOT IN ('draft','returned'))
        )
    """)

    # Owner clarified that old "employee paid" annotations meant custody of company
    # cash. Re-review unposted drafts; do not invent a personal advance from excess.
    env = api.Environment(cr, SUPERUSER_ID, {})
    expenses = env["hr.expense"].search([
        ("petty_batch_id.state", "in", ["draft", "returned"]),
        ("petty_batch_id.fund_id.replenishment_method", "=", "ho_bank"),
        ("company_id.name", "=", "So Mot - Central Warehouse"),
        ("cwh_source", "=", "employee"), ("petty_move_id", "=", False)])
    for batch in expenses.petty_batch_id:
        rows = expenses.filtered(lambda e: e.petty_batch_id == batch)
        batch.message_post(body="Funding policy update: %s unposted expense(s), previously labelled employee-paid (%.2f), now default to company fund. Payer retained. Identify any actual personal advance explicitly before resubmission. No accounting entries posted." % (len(rows), sum(rows.mapped("total_amount"))))
    expenses.write({"cwh_source": "fund", "cwh_split_amount": 0})
