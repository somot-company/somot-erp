from pathlib import Path
import sys,json,time,importlib.util
root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root/'custom-addons/somot_payment_proof/lib'))
from rapid_engine import RapidProofReader
from reader import read_image
reader=RapidProofReader()
samples=json.loads((root/'backups/proof_rapid_20261122/samples.json').read_text())
results=[]
for sample in samples:
 path=Path(sample['file']);rapid=reader.read(path.read_bytes());started=time.perf_counter();tess=read_image(path);elapsed=time.perf_counter()-started
 row={'proof_id':sample['proof_id'],'rapid_ref':rapid['reference'],'tesseract_ref':tess['reference'],'saved_ref':sample['reference'],
      'rapid_amount':rapid['amount'],'tesseract_amount':tess['amount'],'rapid_seconds':rapid['elapsed_seconds'],'tesseract_seconds':round(elapsed,3)}
 print(row,flush=True);results.append(row)
 (root/'backups/proof_rapid_20261122'/('rapid-%s.json'%sample['proof_id'])).write_text(json.dumps(rapid,ensure_ascii=False,indent=2))
(root/'backups/proof_rapid_20261122/benchmark.json').write_text(json.dumps(results,indent=2))
