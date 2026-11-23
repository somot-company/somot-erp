"""Run only through the matching Odoo shell service; opt-in, no business data seed."""
import logging
import os
import time

expected = os.environ["SOMOT_EXPECTED_DB"]
deployment = os.environ["SOMOT_DEPLOY_ENV"]
assert deployment in ("production", "staging")
assert env.cr.dbname == expected
parameters = env["ir.config_parameter"].sudo()
assert parameters.get_param("somot.deployment_environment") == deployment
uat = parameters.get_param("somot.uat_environment") in ("True", "true", "1")
assert uat == (deployment == "staging")
assert "somot.payment.proof" in env.registry
log = logging.getLogger("somot.proof.queue")
while True:
    try:
        env.invalidate_all()
        env["somot.payment.proof"]._cron_process()
        env.cr.commit()
    except Exception:
        env.cr.rollback()
        log.error("Proof queue batch failed; transaction rolled back (details withheld).")
    time.sleep(2)
