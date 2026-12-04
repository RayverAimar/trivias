"""Build data/catalog.json: the bilingual metadata the hub needs."""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

COLLECTIONS = [
    {"id": "harry-potter", "name": {"es": "Harry Potter", "en": "Harry Potter"}},
    {"id": "libros", "name": {"es": "Libros y cine", "en": "Books & film"}},
    {"id": "musica", "name": {"es": "Música", "en": "Music"}},
]

ENTRIES = [
    (
        "piedra-filosofal",
        "harry-potter",
        {"es": "La piedra filosofal", "en": "The Philosopher's Stone"},
        {
            "es": "El primer año: el andén, el espejo y las tres pruebas del final.",
            "en": "First year: the platform, the mirror and the three trials.",
        },
    ),
    (
        "camara-secreta",
        "harry-potter",
        {"es": "La cámara secreta", "en": "The Chamber of Secrets"},
        {
            "es": "Diarios, pársel y todo lo que la película dejó afuera.",
            "en": "Diaries, Parseltongue and everything the film left out.",
        },
    ),
    (
        "prisionero-de-azkaban",
        "harry-potter",
        {"es": "El prisionero de Azkaban", "en": "The Prisoner of Azkaban"},
        {
            "es": "El mapa, el giratiempo y la noche en que cambia todo.",
            "en": "The map, the Time-Turner and the night everything changes.",
        },
    ),
    (
        "prisionero-de-azkaban-volumen-2",
        "harry-potter",
        {
            "es": "El prisionero de Azkaban vol. 2",
            "en": "The Prisoner of Azkaban vol. 2",
        },
        {
            "es": "Otras 30, de la letra chica del libro.",
            "en": "Another 30, from the book's fine print.",
        },
    ),
    (
        "caliz-de-fuego",
        "harry-potter",
        {"es": "El cáliz de fuego", "en": "The Goblet of Fire"},
        {
            "es": "Las tres pruebas del Torneo y el cementerio.",
            "en": "The three tasks of the Tournament, and the graveyard.",
        },
    ),
    (
        "orden-del-fenix",
        "harry-potter",
        {"es": "La Orden del Fénix", "en": "The Order of the Phoenix"},
        {
            "es": "El libro más largo, y el que más recortó el cine.",
            "en": "The longest book, and the one the films cut most.",
        },
    ),
    (
        "misterio-del-principe",
        "harry-potter",
        {"es": "El misterio del príncipe", "en": "The Half-Blood Prince"},
        {
            "es": "Recuerdos, horrocruxes y la torre.",
            "en": "Memories, Horcruxes and the tower.",
        },
    ),
    (
        "reliquias-de-la-muerte",
        "harry-potter",
        {"es": "Las reliquias de la muerte", "en": "The Deathly Hallows"},
        {"es": "El único año sin colegio.", "en": "The only year without school."},
    ),
    (
        "el-principito",
        "libros",
        {"es": "El Principito", "en": "The Little Prince"},
        {
            "es": "Diez preguntas sobre el libro de Saint-Exupéry.",
            "en": "Ten questions on Saint-Exupéry's book.",
        },
    ),
    (
        "coraline",
        "libros",
        {"es": "Coraline", "en": "Coraline"},
        {
            "es": "La puerta pequeña, los botones y el otro mundo.",
            "en": "The little door, the buttons and the other world.",
        },
    ),
    (
        "bts-armys-antiguas",
        "musica",
        {"es": "Examen ARMY", "en": "ARMY Entrance Exam"},
        {
            "es": "Veinte preguntas de la era escolar en adelante.",
            "en": "Twenty questions from the school era onwards.",
        },
    ),
    (
        "bts-volumen-2",
        "musica",
        {"es": "Examen ARMY vol. 2", "en": "ARMY Exam vol. 2"},
        {
            "es": "Créditos, letras y apodos de archivo.",
            "en": "Credits, lyrics and deep-cut nicknames.",
        },
    ),
    (
        "5sos",
        "musica",
        {"es": "Examen 5SOS", "en": "5SOS Exam"},
        {
            "es": "Del garaje de Sídney a los discos en solitario.",
            "en": "From a Sydney garage to the solo records.",
        },
    ),
]

SECONDS_PER_QUESTION = 26
COVERS = "assets/img/covers"


def read_cover(slug):
    for suffix in (".jpg", ".png", ".webp", ".avif"):
        if (ROOT / COVERS / f"{slug}{suffix}").exists():
            return f"{COVERS}/{slug}{suffix}"
    return None


def read_brand(slug):
    css = (ROOT / "assets" / "themes" / f"{slug}.css").read_text(encoding="utf-8")

    def value(name):
        marker = f"--{name}:"
        start = css.index(marker) + len(marker)
        return css[start : css.index(";", start)].strip()

    return {
        "accent": value("accent"),
        "coverBg": value("cover-bg"),
        "coverInk": value("cover-ink"),
    }


items = []
for slug, collection, name, blurb in ENTRIES:
    questions = json.loads(
        (ROOT / "data" / "es" / f"{slug}.json").read_text(encoding="utf-8")
    )["questions"]
    items.append(
        {
            "slug": slug,
            "collection": collection,
            "name": name,
            "blurb": blurb,
            "count": len(questions),
            "minutes": max(3, round(len(questions) * SECONDS_PER_QUESTION / 60)),
            "cover": read_cover(slug),
            **read_brand(slug),
        }
    )

languages = sorted(p.name for p in (ROOT / "data").iterdir() if p.is_dir())
translated = {
    lang: sorted(p.stem for p in (ROOT / "data" / lang).glob("*.json"))
    for lang in languages
}

credits = json.loads((ROOT / "data" / "credits.json").read_text(encoding="utf-8"))
for item in items:
    if item["cover"] and item["slug"] not in credits:
        raise SystemExit(
            f"{item['slug']}: la portada no tiene atribución en data/credits.json"
        )

payload = {"collections": COLLECTIONS, "items": items, "translated": translated}
(ROOT / "data" / "catalog.json").write_text(
    json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
)

print(f"{len(items)} quizzes, {sum(i['count'] for i in items)} questions")
for lang, slugs in translated.items():
    print(f"  {lang}: {len(slugs)} translated")
