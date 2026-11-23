from pathlib import Path
import subprocess
root=Path(__file__).resolve().parents[2]
with (root/'integration/payment_proof/main_worker.py').open() as source:
    subprocess.run([str(root/'venv-odoo19/bin/python'),str(root/'odoo/odoo-bin'),'shell',
        '-c',str(root/'config/odoo.conf'),'-d','somot_erp',
        '--no-http','--logfile',str(Path.home()/'.local/state/somot-proof-main-worker.log')],stdin=source,check=True)
