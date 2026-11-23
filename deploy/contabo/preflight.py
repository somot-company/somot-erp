"""Fail closed on an unfinished Odoo config, without printing secrets."""
import configparser
import stat
import sys
from pathlib import Path

def check(path):
    path = Path(path)
    if stat.S_IMODE(path.stat().st_mode) & 0o007:
        raise ValueError("Odoo config must not be readable by other users")
    cfg = configparser.ConfigParser(interpolation=None)
    cfg.read(path)
    c = cfg["options"]
    password = c.get("admin_passwd", "")
    if len(password) < 24 or "__SET_" in password or password == "CHANGE_ME_LOCAL_ONLY":
        raise ValueError("Set a strong unique Odoo master password before start")
    if c.get("http_interface") != "127.0.0.1" or c.getboolean("list_db") or not c.getboolean("proxy_mode"):
        raise ValueError("Require loopback listener, hidden DB list and proxy mode")
    db = c["db_name"]
    if c["dbfilter"] != f"^{db}$":
        raise ValueError("Database filter must select exactly the environment DB")

if __name__ == "__main__":
    check(sys.argv[1])
