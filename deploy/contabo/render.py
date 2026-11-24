"""Render reviewed server files only; never install services, alter DNS or deploy."""
import argparse
import ipaddress
import json
import re
from pathlib import Path

HOST = re.compile(r"(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$")
DB = re.compile(r"[a-z][a-z0-9_]{0,62}$")

def validate(settings):
    ipaddress.IPv4Address(settings["server_ipv4"])
    used_ports, domains, databases, names = set(), set(), set(), set()
    envs = settings["environments"]
    if not envs:
        raise ValueError("No environments")
    for env in envs:
        name = env["name"]
        if name not in {"production", "staging"} or name in names:
            raise ValueError("Environment must be unique production/staging")
        names.add(name)
        domain = env["domain"]
        if not HOST.fullmatch(domain) or domain in domains:
            raise ValueError("Invalid/duplicate domain")
        domains.add(domain)
        database = env["database"]
        if not DB.fullmatch(database) or database in databases:
            raise ValueError("Invalid/duplicate database")
        databases.add(database)
        for key in ["http_port", "gevent_port"]:
            port = env[key]
            if type(port) is not int or not 1024 <= port <= 65535 or port in used_ports:
                raise ValueError("Invalid/duplicate port")
            used_ports.add(port)
        if type(env.get("db_port", 5432)) is not int or not 1024 <= env.get("db_port", 5432) <= 65535:
            raise ValueError("Invalid database port")
        if type(env["workers"]) is not int or not 1 <= env["workers"] <= 8:
            raise ValueError("Workers must be 1..8")
        if type(env["cron_threads"]) is not int or not 0 <= env["cron_threads"] <= 2:
            raise ValueError("Cron threads must be 0..2")
        for option in ("basic_auth", "http2", "compress_assets"):
            if option in env and type(env[option]) is not bool:
                raise ValueError("HTTP options must be booleans")
        if name == "staging" and env["cron_threads"] != 0:
            raise ValueError("Staging cron must remain disabled initially")
    return envs

def render(settings, output):
    envs = validate(settings)
    output = Path(output)
    if output.exists() and any(output.iterdir()):
        raise ValueError("Output directory must be new or empty")
    output.mkdir(parents=True, exist_ok=True)
    def write(name, text):
        path = output / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text)
    write("nginx/00-somot-websocket.conf", "map $http_upgrade $somot_connection_upgrade { default upgrade; '' close; }\n")
    for env in envs:
        name, domain, db = env["name"], env["domain"], env["database"]
        user = f"somot-{name}"
        root = f"/srv/somot/{name}/app"
        data = f"/var/lib/{user}"
        http, gevent = env["http_port"], env["gevent_port"]
        addon_paths = [f"{root}/odoo/addons"] + [f"{root}/oca/{repo}" for repo in ["multi-company", "server-ux", "account-financial-tools", "account-financial-reporting", "reporting-engine", "bank-statement-import", "account-reconcile"]] + [f"{root}/custom-addons"]
        write(f"odoo/{name}.conf", f"""[options]
; MUST replace master password on the server before starting. Never commit it.
admin_passwd = __SET_STRONG_MASTER_PASSWORD__
db_host = False
db_port = {env.get("db_port", 5432)}
db_user = {user}
db_password = False
db_name = {db}
dbfilter = ^{db}$
list_db = False
http_interface = 127.0.0.1
http_port = {http}
gevent_port = {gevent}
proxy_mode = True
workers = {env['workers']}
max_cron_threads = {env['cron_threads']}
limit_memory_soft = 1073741824
limit_memory_hard = 1610612736
limit_time_cpu = 120
limit_time_real = 240
db_maxconn = 8
data_dir = {data}
addons_path = {','.join(addon_paths)}
log_level = info
""")
        common = f"""User={user}
Group={user}
WorkingDirectory={root}
Environment=HOME={data}
Environment=XDG_RUNTIME_DIR=/run/{user}
RuntimeDirectory={user}
RuntimeDirectoryMode=0700
RuntimeDirectoryPreserve=yes
UMask=0077
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=full
ProtectHome=true
Restart=on-failure
RestartSec=5
TimeoutStopSec=180
KillSignal=SIGINT
"""
        write(f"systemd/{user}.service", f"""[Unit]
Description=SO MOT {name} Odoo
After=network.target postgresql.service
Requires=postgresql.service
[Service]
Type=simple
{common}ExecStartPre=/usr/bin/test -f /etc/somot/{name}.conf
ExecStartPre=/usr/bin/python3 {root}/deploy/contabo/preflight.py /etc/somot/{name}.conf
ExecStart={root}/venv-odoo/bin/python {root}/odoo/odoo-bin -c /etc/somot/{name}.conf
[Install]
WantedBy=multi-user.target
""")
        # No queue service enabled automatically. One environment owns one OCR socket.
        write(f"systemd/{user}-ocr.service", f"""[Unit]
Description=SO MOT {name} private RapidOCR
After=network.target
[Service]
Type=simple
{common}ExecStart={root}/venv-proof/bin/python {root}/custom-addons/somot_payment_proof/lib/rapid_server.py
[Install]
WantedBy=multi-user.target
""")
        write(f"systemd/{user}-proof.service", f"""[Unit]
Description=SO MOT {name} scoped proof queue (opt-in)
After={user}.service {user}-ocr.service
Requires={user}-ocr.service
[Service]
Type=simple
{common}Environment=SOMOT_EXPECTED_DB={db}
Environment=SOMOT_DEPLOY_ENV={name}
StandardInput=file:{root}/deploy/contabo/proof_queue.py
ExecStart={root}/venv-odoo/bin/python {root}/odoo/odoo-bin shell -c /etc/somot/{name}.conf -d {db} --no-http
[Install]
WantedBy=multi-user.target
""")
        auth = f'        auth_basic "SO MOT {name}";\n        auth_basic_user_file /etc/somot/{name}.htpasswd;\n' if env.get("basic_auth", name == "staging") else ""
        web = f"""    location = /web/database {{ return 404; }}
    location ^~ /web/database/ {{ return 404; }}
    location / {{
{auth}        proxy_pass http://127.0.0.1:{http};
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_redirect off;
        proxy_read_timeout 300s;
        proxy_cookie_flags session_id samesite=lax secure;
    }}
    location /websocket {{
{auth}        proxy_pass http://127.0.0.1:{gevent};
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $somot_connection_upgrade;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_read_timeout 720s;
    }}
"""
        write(f"nginx/{name}-http-bootstrap.conf", f"""# Use only before certificates exist. Application is deliberately unavailable.
server {{
    listen 80;
    server_name {domain};
    location ^~ /.well-known/acme-challenge/ {{ root /var/www/letsencrypt; }}
    location / {{ return 503; }}
}}
""")
        http2 = " http2" if env.get("http2", False) else ""
        compression = """    gzip_vary on;
    gzip_proxied any;
    gzip_comp_level 5;
    gzip_min_length 1024;
    gzip_types text/plain text/css application/javascript text/javascript application/json image/svg+xml;
""" if env.get("compress_assets", False) else ""
        write(f"nginx/{name}-https.conf", f"""server {{
    listen 80;
    server_name {domain};
    location ^~ /.well-known/acme-challenge/ {{ root /var/www/letsencrypt; }}
    location / {{ return 301 https://$host$request_uri; }}
}}
server {{
    listen 443 ssl{http2};
    server_name {domain};
    ssl_certificate /etc/letsencrypt/live/{domain}/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/{domain}/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    client_max_body_size 20m;
{compression}    add_header X-Content-Type-Options nosniff always;
{web}}}
""")
        write(f"backup/{user}-backup.service", f"""[Unit]
Description=Quiesced SO MOT {name} DB and filestore backup
[Service]
Type=oneshot
ExecStart=/usr/local/sbin/somot-backup {name} {db}
UMask=0077
""")
        hour = "02:30:00" if name == "production" else "03:30:00"
        write(f"backup/{user}-backup.timer", f"""[Unit]
Description=Daily SO MOT {name} backup (Asia/Manila)
[Timer]
OnCalendar=*-*-* {hour} Asia/Manila
Persistent=true
Unit={user}-backup.service
[Install]
WantedBy=timers.target
""")
    write("DNS.txt", "\n".join(f"A {e['domain']} {settings['server_ipv4']} (DNS-only initially)" for e in envs) + "\n")
    return output

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--settings", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    destination = render(json.loads(args.settings.read_text()), args.output)
    print(f"Rendered templates only: {destination}. Install nothing until reviewed.")
