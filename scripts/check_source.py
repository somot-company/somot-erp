"""Static checks without importing Odoo or writing bytecode."""
from pathlib import Path
import ast
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
counts = {"python": 0, "xml": 0, "modules": 0}
for base in ["custom-addons", "integration", "scripts", "deploy"]:
    for path in (ROOT / base).rglob("*"):
        if any(p in path.parts for p in ["node_modules", "__pycache__"]):
            continue
        if path.suffix == ".py":
            ast.parse(path.read_text(), filename=str(path))
            counts["python"] += 1
            if path.name == "__manifest__.py":
                manifest = ast.literal_eval(path.read_text())
                assert manifest.get("license"), path
                for item in manifest.get("data", []):
                    assert (path.parent / item).is_file(), (path, item)
                counts["modules"] += 1
        elif path.suffix == ".xml":
            ET.parse(path)
            counts["xml"] += 1
print("PASS", counts)
