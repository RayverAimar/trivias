"""List distractor notes that are too short to teach anything."""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIMIT = 60

slug = sys.argv[1]
data = json.loads((ROOT / "data" / "es" / f"{slug}.json").read_text(encoding="utf-8"))

for qi, question in enumerate(data["questions"]):
    weak = [
        (oi, label, note)
        for oi, (label, note) in enumerate(question["opts"])
        if oi != question["a"] and len(note.strip()) < LIMIT
    ]
    if not weak:
        continue
    right = question["opts"][question["a"]]
    print(f"\n[{qi}] {question['era']} — {question['q']}")
    print(f"     OK  {right[0]}  ::  {right[1]}")
    for oi, label, note in weak:
        print(f"     {oi}   {label}  ::  {note}")
