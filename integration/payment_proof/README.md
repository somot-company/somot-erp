# Payment proof OCR — Python foundation

> Current deployment status (23 November 2026): main and UAT workers are enabled; auto-save/quick-edit, RapidOCR, transaction time extraction and reconciled-image retention are implemented. Earlier foundation/UAT sections below are historical notes; consult `docs/project/STATUS.md` and `docs/DEPLOYMENT.md` before deployment.

Local OCR foundation plus UAT Odoo addon `somot_payment_proof`: branch-scoped Discuss image ingestion, confirmation, duplicate guards and read-only proof suggestions in Reconcile. No revenue creation or automatic bank reconciliation. Main database is not activated.

## Deployment (Ubuntu host or inside the application container)

```sh
sudo apt-get update
sudo apt-get install -y tesseract-ocr tesseract-ocr-eng
/path/to/venv/bin/python -m pip install -r integration/payment_proof/requirements.txt
/path/to/venv/bin/python integration/payment_proof/reader.py --check
/path/to/venv/bin/python integration/payment_proof/reader.py /path/to/proof.png
```

Code must be included in the deployed checkout. Pushing Git alone does not install OS packages or copy an existing database/attachments. On managed hosting without OS-package access, use an OCR worker/container with Tesseract installed. For Odoo deployment, the worker must explicitly invoke/import this reader; no automatic chat processing exists yet.

PNG/JPEG/WEBP only, max15MB/20MP, English OCR,30-second process timeout. Temporary preprocessed image is deleted. Output includes sensitive raw text; do not log or publish results. Average OCR confidence is not a probability that the reference is correct. Every result requires human confirmation. No branch is inferred from a name. Account roles are extracted only from explicit labels; generic account number is not assigned arbitrarily. Currency is not assumed. Preserve original proof and raw ref; normalized reference retains leading zeroes, removes spaces/hyphens and uppercases. Never substitute O/0 or I/1 automatically.

Current parser uses labelled reference/transaction/confirmation ID and labelled amounts. Unknown layouts, multi-column images and labels merged by OCR may require manual correction. Transaction date stays raw text to avoid guessing ambiguous day/month dates. Real BPI/BDO/GCash samples must be tested before business acceptance.

```sh
cd integration/payment_proof
/path/to/venv/bin/python -m unittest -v test_reader.py
```


## RapidOCR UAT trial (22 November2026)

Canonical readers now live under custom-addons/somot_payment_proof/lib; the old CLI is a compatibility wrapper. RapidOCR runs in a separate `venv-proof-ocr`, not Odoo's venv. Tested Python3.14/Linux CPU, rapidocr3.10.0 (PP-OCRv6 small defaults) and onnxruntime1.32.0. Preserve model files/cache in deployment and download models during build/warmup. Image inference stays local.

```sh
python3 -m venv venv-proof-ocr
venv-proof-ocr/bin/python -m pip install -r integration/payment_proof/requirements-rapid.txt
```

Copy/adapt the two provided systemd user units (paths/user/runtime directory) on the deployment host. `somot-proof-rapid.service` keeps the model resident and listens only on a mode0600 Unix socket under XDG_RUNTIME_DIR. `somot-proof-uat.service` keeps one Odoo shell worker resident and polls every2seconds; it hard-checks the UAT DB/flag and never dispatches unrelated cron tasks. Disable the old timer when using the persistent service. Do not enable both schedulers. Production requires a separately scoped worker and deliberate activation; pushing code alone does not install models/dependencies or database data. Restart workers on code/module deployment.

Set `somot.proof_ocr_engine` to `rapidocr` for the tested local socket backend, or `tesseract` to roll back. Stop the UAT queue service before module schema upgrades. The RapidOCR service must be ready before new queue jobs (a service failure marks OCR error, never guessed ref).

Seven local proof images returned reference and amount with RapidOCR; two known user screenshots matched reference exactly. Observed inference0.7–2seconds, not a guarantee of end-to-end latency or correctness. No independent ground truth for every field; human confirmation remains mandatory. A sideways photo needs a full-image rotation before grouping text regions. Parser retains original OCR text/region geometry. Raw OCR confidence is not reference accuracy.

User-requested chat cleanup: original uploaded message/image evidence moved to proof chatter,20 bot notices removed from the five proof channels;8 saved proofs and images retained. Backup under backups/proof_rapid_20261122 (private, not source distribution). Existing confirmed or manually edited values were preserved.


## Reference-first workflow (UAT update)

Normal image uploads now create no queued chat notice. OCR creates one compact result card. PHP and the Asia/Manila upload date are defaults; raw image date stays separate evidence. Explicit other OCR currency is retained. A valid unique reference is automatically Saved; no employee confirmation or receiving journal is required. Missing reference/duplicates require Edit. Saved is not bank-reconciled. The Edit link opens a small native modal and updates the existing card, with native tracking and branch/owner permissions. Bank mentions populate an editable Bank label only; accounting can optionally select the actual receiving account. Ref-first Reconcile hints distinguish mismatching amounts. Posting/reconciliation still uses the existing accounting workflow.


## Reconcile transfer priority (UAT)

A saved proof matching the full bank reference and amount prioritizes eligible Transfer detail rows for its branch before the bounded general scan. Source branch/date/type/query filters and native allocation checks remain authoritative. Green Proof Match badges and a Transfers/branch filter help locate rows. Multiple candidates remain manual choices; ref-only amount differences are labelled. The lookup reads bank label and move reference with token boundaries and a±7day proof-date window. It never creates revenue, links a proof to a source automatically, posts accounting or reconciles money. Use `verify_step4.py` through UAT Odoo shell for the205row/ambiguity/filter/guard rollback scenarios.


### Independent receiving journals
Each real receiving wallet must map to its own bank journal and liquidity account, even when the brand is the same. `setup_six_banks_uat.py` is an explicit UAT-only, idempotent setup using existing destination master records, preserving existing statements/moves and creating no openings. Do not execute it on production. Production migration requires a separate reviewed plan and opening balances. `verify_six_banks.py` rolls back all fixtures and checks destination recognition, native import journal selection, proof wallet isolation and dashboard identity/balances. Bank mentions can be sender names; exact recipient account or unambiguous masked suffix plus bank token is needed to assign a destination. Exports without account numbers require explicit user selection in the import wizard.
