"""Apply reviewed text edits to data/es/*.json.

Edits are addressed by field path so a rewrite can be reviewed as a diff
instead of by retyping whole files.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def apply(slug, edits):
    path = ROOT / "data" / "es" / f"{slug}.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    changed = 0

    for key, value in edits.items():
        parts = key.split(".")
        if parts[0] == "ranks":
            data["ranks"][int(parts[1])][parts[2]] = value
        elif parts[0] == "perfectNote":
            data["perfectNote"] = value
        elif parts[0] == "intro":
            data["intro"] = value
        elif parts[0] == "q":
            question = data["questions"][int(parts[1])]
            if parts[2] == "opt":
                question["opts"][int(parts[3])][int(parts[4])] = value
            else:
                question[parts[2]] = value
        else:
            raise SystemExit(f"{slug}: unknown field {key}")
        changed += 1

    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return changed


if __name__ == "__main__":
    payload = json.load(sys.stdin)
    total = sum(apply(slug, edits) for slug, edits in payload.items())
    print(f"{total} fields updated across {len(payload)} files")
