"""Check every quiz before it ships.

Run with no arguments to check all of them, or pass slugs to narrow it down.
Exits non-zero when anything is wrong, so it can gate a commit.

    python3 tools/check_quizzes.py
    python3 tools/check_quizzes.py 5sos coraline
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
FALLBACK = "es"

# A note that only negates leaves the player who picked that option with nothing.
EMPTY_NOTE = re.compile(
    r"^(no|tampoco|nada que ver|ni |jam[áa]s|it does not|nothing to do|neither)\b[^.]{0,26}\.$",
    re.I,
)
POSITION_REFERENCE = re.compile(r"\b(est[áa] primera|primera opci[óo]n|la opci[óo]n de arriba|first option|option above)\b", re.I)


def languages():
    return sorted(p.name for p in DATA.iterdir() if p.is_dir())


def load(lang, slug):
    return json.loads((DATA / lang / f"{slug}.json").read_text(encoding="utf-8"))


def check_quiz(lang, slug, data, problems):
    where = f"{lang}/{slug}"
    count = len(data["questions"])

    for field in ("slug", "name", "title", "intro", "perfectNote"):
        if not data.get(field):
            problems.append(f"{where}: {field} vacío")
    if data["slug"] != slug:
        problems.append(f"{where}: el campo slug no coincide con el nombre del archivo")

    tiers = data["ranks"]
    if [t["min"] for t in tiers] != sorted(t["min"] for t in tiers):
        problems.append(f"{where}: los tramos no van de menor a mayor")
    if tiers[-1]["min"] > count:
        problems.append(f"{where}: el tramo más alto ({tiers[-1]['min']}) es inalcanzable con {count} preguntas")
    for i, tier in enumerate(tiers):
        if not tier.get("label") or not tier.get("note"):
            problems.append(f"{where}: el tramo {i} le falta label o note")

    for qi, question in enumerate(data["questions"]):
        at = f"{where}[{qi}]"
        if not question["q"].strip().endswith("?"):
            problems.append(f"{at}: la pregunta no termina en signo de interrogación")
        for field in ("era", "q", "why"):
            if not question.get(field):
                problems.append(f"{at}: {field} vacío")

        options = question["opts"]
        answer = question["a"]
        if not isinstance(answer, int) or not 0 <= answer < len(options):
            problems.append(f"{at}: el índice de respuesta correcta está fuera de rango")
            continue

        labels = [label for label, _ in options]
        if len(set(labels)) != len(labels):
            problems.append(f"{at}: hay dos opciones con el mismo texto")

        era = question["era"].lower()
        correct = labels[answer].lower()
        leak = [word for word in era.split() if len(word) > 5 and word in correct]
        if leak:
            problems.append(f"{at}: el capítulo filtra la respuesta ({', '.join(leak)})")

        for oi, (label, note) in enumerate(options):
            if not label or not note:
                problems.append(f"{at}[{oi}]: opción sin texto o sin nota")
                continue
            if oi != answer and EMPTY_NOTE.match(note.strip()):
                problems.append(f"{at}[{oi}]: la nota solo niega → {note}")
            if POSITION_REFERENCE.search(note):
                problems.append(f"{at}[{oi}]: la nota apela a la posición, y las opciones se barajan")
        if POSITION_REFERENCE.search(question["why"]):
            problems.append(f"{at}: la explicación apela a la posición, y las opciones se barajan")


def check_pair(slug, base, other, lang, problems):
    where = f"{slug} ({FALLBACK} vs {lang})"
    if len(base["questions"]) != len(other["questions"]):
        problems.append(f"{where}: distinto número de preguntas")
        return
    if [t["min"] for t in base["ranks"]] != [t["min"] for t in other["ranks"]]:
        problems.append(f"{where}: los tramos de puntaje no coinciden")
    for qi, (a, b) in enumerate(zip(base["questions"], other["questions"])):
        if a["a"] != b["a"]:
            problems.append(f"{where}[{qi}]: distinto índice de respuesta correcta")
        if len(a["opts"]) != len(b["opts"]):
            problems.append(f"{where}[{qi}]: distinto número de opciones")


def main(wanted):
    catalog = json.loads((DATA / "catalog.json").read_text(encoding="utf-8"))
    registered = {item["slug"] for item in catalog["items"]}
    problems = []
    checked = 0

    slugs = sorted(p.stem for p in (DATA / FALLBACK).glob("*.json"))
    if wanted:
        unknown = set(wanted) - set(slugs)
        if unknown:
            print(f"no existen en data/{FALLBACK}: {', '.join(sorted(unknown))}")
            return 1
        slugs = [s for s in slugs if s in wanted]

    for slug in slugs:
        if slug not in registered:
            problems.append(f"{slug}: no está en data/catalog.json, así que no aparece en la portada")
        base = load(FALLBACK, slug)
        check_quiz(FALLBACK, slug, base, problems)
        checked += 1
        if not (ROOT / "assets" / "themes" / f"{slug}.css").exists():
            problems.append(f"{slug}: falta assets/themes/{slug}.css")
        for lang in languages():
            if lang == FALLBACK or not (DATA / lang / f"{slug}.json").exists():
                continue
            other = load(lang, slug)
            check_quiz(lang, slug, other, problems)
            check_pair(slug, base, other, lang, problems)
            checked += 1

    print(f"{checked} archivos revisados, {len(problems)} problemas")
    for problem in problems:
        print(f"  {problem}")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(set(sys.argv[1:])))
