import importlib.util
import os
import sys
import types
import unittest
from pathlib import Path
from unittest.mock import Mock,patch
spec=importlib.util.spec_from_file_location('firebase_auth_adapter',Path(__file__).resolve().parents[2]/'custom-addons/somot_revenue_control/firebase_sales.py')
adapter=importlib.util.module_from_spec(spec)
with patch.dict(sys.modules,{'requests':types.ModuleType('requests')}):spec.loader.exec_module(adapter)
class FirebaseAuthentication(unittest.TestCase):
 def modules(self,project='somotwebapp'):
  google=types.ModuleType('google');auth=types.ModuleType('google.auth');google.auth=auth
  creds=Mock(token='TEST_ACCESS_TOKEN');auth.default=Mock(return_value=(creds,project))
  transport=types.ModuleType('google.auth.transport');request=types.ModuleType('google.auth.transport.requests');request.Request=Mock()
  return {'google':google,'google.auth':auth,'google.auth.transport':transport,'google.auth.transport.requests':request},auth,creds
 def test_server_uses_datastore_adc_without_cli(self):
  modules,auth,creds=self.modules()
  with patch.dict(sys.modules,modules),patch.dict(os.environ,{'GOOGLE_APPLICATION_CREDENTIALS':'/private/staging.json'},clear=True),patch.object(adapter.subprocess,'run') as cli:
   self.assertEqual(adapter._access_token(),'TEST_ACCESS_TOKEN');cli.assert_not_called()
  auth.default.assert_called_once_with(scopes=['https://www.googleapis.com/auth/datastore']);creds.refresh.assert_called_once()
 def test_wrong_project_fails_closed(self):
  modules,auth,creds=self.modules('another-project')
  with patch.dict(sys.modules,modules),patch.dict(os.environ,{'GOOGLE_APPLICATION_CREDENTIALS':'/private/staging.json'},clear=True),patch.object(adapter.subprocess,'run') as cli:
   with self.assertRaisesRegex(ValueError,'server authentication failed'):adapter._access_token()
   cli.assert_not_called();creds.refresh.assert_not_called()
 def test_configured_bad_adc_does_not_fallback(self):
  modules,auth,creds=self.modules();creds.refresh.side_effect=RuntimeError('private internal detail')
  with patch.dict(sys.modules,modules),patch.dict(os.environ,{'GOOGLE_APPLICATION_CREDENTIALS':'/private/staging.json'},clear=True),patch.object(adapter.subprocess,'run') as cli:
   with self.assertRaises(ValueError) as error:adapter._access_token()
   self.assertNotIn('private internal detail',str(error.exception));cli.assert_not_called()
 def test_local_cli_path_retained(self):
  with patch.dict(os.environ,{},clear=True),patch.object(adapter.subprocess,'run',return_value=types.SimpleNamespace(returncode=0,stdout='LOCAL_TEST_TOKEN\n')) as cli:
   self.assertEqual(adapter._access_token(),'LOCAL_TEST_TOKEN');self.assertIn('application-default',cli.call_args.args[0])
