import configparser
import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("contabo_render", HERE / "render.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
pre_spec = importlib.util.spec_from_file_location("preflight", HERE / "preflight.py")
pre = importlib.util.module_from_spec(pre_spec)
pre_spec.loader.exec_module(pre)

class DeploymentTests(unittest.TestCase):
    def settings(self):
        return json.loads((HERE / "settings.example.json").read_text())
    def test_isolation_and_loopback(self):
        with tempfile.TemporaryDirectory() as folder:
            module.render(self.settings(), folder)
            for name, port in [("production", "8069"), ("staging", "8169")]:
                path = Path(folder) / "odoo" / f"{name}.conf"
                cfg = configparser.ConfigParser(interpolation=None)
                cfg.read(path)
                c = cfg["options"]
                self.assertEqual(c["db_name"], f"somot_{name}")
                self.assertEqual(c["http_port"], port)
                self.assertEqual(c["db_port"], "5433")
                self.assertEqual(c["data_dir"], f"/var/lib/somot-{name}")
                self.assertEqual(c["http_interface"], "127.0.0.1")
                path.chmod(0o640)
                with self.assertRaises(ValueError): pre.check(path)
                path.write_text(path.read_text().replace("__SET_STRONG_MASTER_PASSWORD__", "unit-test-only-not-real-credential"))
                pre.check(path)
                nginx = (Path(folder) / "nginx" / f"{name}-https.conf").read_text()
                self.assertIn("/websocket", nginx)
                self.assertIn("/web/database/", nginx)
                self.assertNotIn("auth_basic_user_file", nginx)
                if name == "staging":
                    self.assertIn("listen 443 ssl http2", nginx)
                    self.assertIn("gzip_types text/plain text/css application/javascript", nginx)
                else:
                    self.assertNotIn("gzip_types", nginx)
                    self.assertNotIn("ssl http2", nginx)
    def test_staging_auth_remains_default_unless_explicitly_disabled(self):
        settings = self.settings()
        del settings['environments'][1]['basic_auth']
        with tempfile.TemporaryDirectory() as folder:
            module.render(settings, folder)
            self.assertIn('auth_basic_user_file', (Path(folder)/'nginx/staging-https.conf').read_text())
        settings['environments'][1]['basic_auth'] = 'false'
        with self.assertRaises(ValueError): module.validate(settings)
    def test_reject_injection_and_collisions(self):
        for key, value in [("domain", "a.test; return 200"), ("database", "x;DROP"), ("http_port", 8169), ("workers", 0)]:
            settings = self.settings()
            settings["environments"][0][key] = value
            with self.assertRaises(ValueError): module.validate(settings)
    def test_staging_cron_and_overwrite_guard(self):
        settings = self.settings()
        settings["environments"][1]["cron_threads"] = 1
        with self.assertRaises(ValueError): module.validate(settings)
        with tempfile.TemporaryDirectory() as folder:
            module.render(self.settings(), folder)
            with self.assertRaises(ValueError): module.render(self.settings(), folder)

if __name__ == "__main__": unittest.main()
