import importlib.util
import unittest
from pathlib import Path
spec=importlib.util.spec_from_file_location('staging_google_proxy',Path(__file__).with_name('staging_google_proxy.py'))
proxy=importlib.util.module_from_spec(spec);spec.loader.exec_module(proxy)
class GoogleProxyPolicy(unittest.TestCase):
 def test_google_tls_only(self):
  for host in proxy.ALLOWED_HOSTS:self.assertEqual(proxy.allowed_target(host+':443'),(host,443))
 def test_other_destinations_rejected(self):
  for value in ['erp.somot.work:443','smtp.gmail.com:465','firestore.googleapis.com:80','oauth2.googleapis.com:587','127.0.0.1:5433','169.254.169.254:80','firestore.googleapis.com.evil.example:443','user@firestore.googleapis.com:443','firestore.googleapis.com.:443','https://firestore.googleapis.com:443']:
   with self.subTest(value=value),self.assertRaises(ValueError):proxy.allowed_target(value)
