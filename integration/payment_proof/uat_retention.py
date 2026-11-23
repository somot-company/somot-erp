assert env.cr.dbname=='somot_uat_20261120'
print('Removed proof images:',env['somot.payment.proof']._cron_purge_reconciled_images())
env.cr.commit()
