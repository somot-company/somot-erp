"""CLI/import compatibility wrapper for the deployed addon OCR library."""
from importlib.util import spec_from_file_location, module_from_spec
from pathlib import Path
_spec=spec_from_file_location('somot_proof_reader',Path(__file__).resolve().parents[2]/'custom-addons/somot_payment_proof/lib/reader.py')
_module=module_from_spec(_spec);_spec.loader.exec_module(_module)
parse_text=_module.parse_text
read_image=_module.read_image
check_runtime=_module.check_runtime
normalize_reference=_module.normalize_reference
strip_copy_icons=_module.strip_copy_icons
if __name__=='__main__':_module.main()
