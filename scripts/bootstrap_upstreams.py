"""Restore exact upstream source revisions without touching existing checkouts."""
from pathlib import Path
import json
import subprocess

ROOT = Path(__file__).resolve().parents[1]
def git(*args):
    return subprocess.check_output(["git", *map(str, args)], text=True).strip()

def main():
    sources = json.loads((ROOT / "upstream.lock.json").read_text())["sources"]
    # Preflight every existing source before creating any missing checkout.
    for item in sources:
        target = ROOT / item["path"]
        if target.exists():
            if git("-C", target, "rev-parse", "HEAD") != item["commit"] or git("-C", target, "status", "--porcelain"):
                raise SystemExit(f"Refusing changed or different checkout: {target}")
    for item in sources:
        target = ROOT / item["path"]
        if target.exists():
            print(f"OK {item['path']}")
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(["git", "init", str(target)], check=True)
        subprocess.run(["git", "-C", str(target), "remote", "add", "origin", item["url"]], check=True)
        subprocess.run(["git", "-C", str(target), "fetch", "--depth", "1", "origin", item["commit"]], check=True)
        subprocess.run(["git", "-C", str(target), "checkout", "--detach", "FETCH_HEAD"], check=True)
        assert git("-C", target, "rev-parse", "HEAD") == item["commit"]

if __name__ == "__main__":
    main()
