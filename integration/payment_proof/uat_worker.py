"""Persistent scoped UAT queue worker. Never dispatches unrelated cron jobs."""
import time
assert env.cr.dbname=='somot_uat_20261120'
assert env['ir.config_parameter'].sudo().get_param('somot.uat_environment')
while True:
    try:
        env.invalidate_all()
        env['somot.payment.proof']._cron_process()
        env.cr.commit()
    except Exception:
        env.cr.rollback()
    time.sleep(2)
