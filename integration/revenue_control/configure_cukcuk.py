#!/usr/bin/env python3
import getpass
import json
import os
from pathlib import Path

path = Path.home() / '.config' / 'somot' / 'cukcuk.json'
app_id = getpass.getpass('CUKCUK App ID (hidden): ').strip()
passcode = getpass.getpass('CUKCUK Pass code (hidden): ').strip()
if not app_id or not passcode:
    raise SystemExit('Both values are required; nothing saved.')
path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
fd = os.open(str(path), os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
os.fchmod(fd, 0o600)
with os.fdopen(fd, 'w') as output:
    json.dump({'domain':'somotvietnamesecuisine', 'tenant_url':'https://somotvietnamesecuisine.cukcuk.com', 'app_id':app_id, 'passcode':passcode}, output)
print('Connection settings saved outside the repository. No API request was made.')
