from pathlib import Path
import subprocess
root=Path(__file__).resolve().parents[2]
with (root/'integration/payment_proof/uat_retention.py').open() as source:
    subprocess.run([str(root/'venv-odoo19/bin/python'),str(root/'odoo/odoo-bin'),'shell',
        '-c',str(Path.home()/'.config/somot-erp/uat.conf'),'-d','somot_uat_20261120',
        '--no-http','--logfile',str(Path.home()/'.local/state/somot-proof-retention.log')],stdin=source,check=True)
