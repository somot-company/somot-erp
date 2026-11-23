from odoo import api, SUPERUSER_ID

def migrate(cr, version):
    cr.execute("""UPDATE somot_revenue_expectation e
        SET final_amount=e.expected_amount,
            reviewed=(d.state='approved'),
            amount_confirmed=(d.account_move_id IS NOT NULL)
        FROM somot_revenue_day d WHERE d.id=e.day_id""")
    env=api.Environment(cr,SUPERUSER_ID,{})
    env['somot.revenue.day'].search([])._sync_review_state()
