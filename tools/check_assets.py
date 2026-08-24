"""Check the front-end for the mistakes a static site fails silently on.

Nothing here runs a browser: it reads the sources and cross-references them, so a
class that lost its rule, an icon that was never drawn, a translation key missing
from one language or an unreadable cover pair fails the build instead of the page.

    python3 tools/check_assets.py
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSS = sorted((ROOT / "assets").rglob("*.css"))
JS = sorted((ROOT / "assets").rglob("*.js"))
HTML = sorted(p for p in ROOT.glob("*/index.html")) + [ROOT / "index.html"]
MIN_CONTRAST = 4.5

# Classes the stylesheet defines for markup the browser or an author supplies.
EXTERNAL_CLASSES = {"stagger", "anim-fade", "anim-rise", "anim-pop", "just", "hit", "miss"}

# Every pair of tokens that ends up as text on a background, with what it is, so
# a palette edit cannot quietly drop a note below the readable floor.
TEXT_PAIRS = [
    ("nota de una opción correcta", "--right-fg", "--right-soft"),
    ("nota de una opción errada", "--wrong-fg", "--wrong-soft"),
    ("veredicto de acierto", "--right", "--right-soft"),
    ("veredicto de error", "--wrong", "--wrong-soft"),
    ("letra de una opción acertada", "--bg", "--right"),
    ("letra de una opción errada", "--bg", "--wrong"),
    ("nota de una opción sin responder", "--fg-soft", "--surface"),
    ("nota de una opción descartada", "--fg-dim", "--surface"),
    ("texto de una opción descartada", "--fg-mid", "--surface"),
    ("texto de una opción", "--fg", "--surface"),
    ("explicación del porqué", "--fg-mid", "--surface"),
    ("meta de una tarjeta", "--fg-dim", "--surface"),
    ("numeración del repaso", "--fg-faint", "--surface"),
    ("nota de rango", "--fg-soft", "--bg"),
    ("cuerpo sobre el fondo", "--fg", "--bg"),
]


def read(paths):
    return {path: path.read_text(encoding="utf-8") for path in paths}


NAME = re.compile(r"^[a-z][\w-]*$")


def css_classes(sources):
    found = set()
    for text in sources.values():
        clean = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
        clean = re.sub(r"@import[^;]+;", "", clean)
        for block in re.findall(r"([^{}]+)\{", clean):
            found.update(re.findall(r"\.([A-Za-z][\w-]*)", block))
    return found


def names_in(value):
    return {part for part in re.split(r"[\s]+", value) if NAME.match(part)}


# Anything written as a plain string anywhere counts as used: a class, icon or
# text key can be picked by a ternary or built into a template.
def literals(sources):
    found = set()
    for text in sources.values():
        for quoted in re.findall(r'"([^"\n]*)"', text) + re.findall(r"`([^`\n]*)`", text):
            found.update(names_in(quoted))
    return found


def js_classes(sources):
    found = set()
    for text in sources.values():
        for value in re.findall(r'class:\s*"([^"\n]*)"', text):
            found.update(names_in(value))
        for value in re.findall(r'class:\s*`([^`\n]*)`', text):
            found.update(names_in(re.sub(r"\$\{[^}]*\}", " ", value)))
        for value in re.findall(r'classList\.(?:add|remove|toggle)\(([^)]*)\)', text):
            found.update(re.findall(r'"([\w-]+)"', value))
        found.update(re.findall(r'querySelector(?:All)?\("\.([\w-]+)', text))
    return found


def html_classes(sources):
    found = set()
    for text in sources.values():
        for value in re.findall(r'class="([^"]*)"', text):
            found.update(names_in(value))
    return found


def declared_tokens(sources):
    found = set()
    for text in sources.values():
        found.update(re.findall(r"(--[\w-]+)\s*:", text))
    return found


def used_tokens(sources):
    found = set()
    for text in sources.values():
        found.update(re.findall(r"var\((--[\w-]+)", text))
    return found


def js_tokens(sources):
    found = set()
    for text in sources.values():
        found.update(re.findall(r'setProperty\("(--[\w-]+)"', text))
        found.update(re.findall(r"(--[\w-]+)\s*:", text))
        found.update(re.findall(r'"(--[\w-]+)"', text))
    return found


def luminance(hexcolor):
    r, g, b = (int(hexcolor[i:i + 2], 16) / 255 for i in (1, 3, 5))
    def channel(v):
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)


def contrast(a, b):
    hi, lo = sorted((luminance(a), luminance(b)), reverse=True)
    return (hi + 0.05) / (lo + 0.05)


def check_classes(problems):
    css, js, html = read(CSS), read(JS), read(HTML)
    styled = css_classes(css)
    written = js_classes(js) | html_classes(html)
    mentioned = literals(js) | written

    for name in sorted(written - styled - EXTERNAL_CLASSES):
        problems.append(f"clase sin regla de estilo: .{name}")
    for name in sorted(styled - mentioned - EXTERNAL_CLASSES):
        problems.append(f"regla de estilo que nadie usa: .{name}")

    declared = declared_tokens(css)
    read_anywhere = used_tokens(css) | js_tokens(js)
    for token in sorted(read_anywhere - declared - js_tokens(js)):
        problems.append(f"token sin declarar: {token}")
    for token in sorted(declared - read_anywhere):
        problems.append(f"token declarado que nadie lee: {token}")


def check_icons(problems):
    dom = (ROOT / "assets/lib/dom.js").read_text(encoding="utf-8")
    drawn = set(re.findall(r"^\s{2}([A-Za-z]\w*):", dom, re.M))
    asked = set()
    for text in read(JS).values():
        asked.update(re.findall(r'icon\("(\w+)"', text))
    for name in sorted(asked - drawn):
        problems.append(f"icono que no existe: {name}")
    for name in sorted(drawn - literals(read(JS))):
        problems.append(f"icono que nadie dibuja: {name}")


def check_strings(problems):
    text = (ROOT / "assets/lib/i18n.js").read_text(encoding="utf-8")
    tables = {}
    for lang, body in re.findall(r"^  (\w+): \{\n(.*?)^  \},", text, re.S | re.M):
        keys = re.findall(r'^\s+"([^"]+)":', body, re.M)
        for key in {k for k in keys if keys.count(k) > 1}:
            problems.append(f"clave repetida en {lang}: {key}")
        tables[lang] = set(keys)

    every = set().union(*tables.values())
    for lang, keys in tables.items():
        for key in sorted(every - keys):
            problems.append(f"falta la traducción {lang} de {key}")

    sources = read(JS)
    joined = "\n".join(sources.values())
    asked = set(re.findall(r'\bt\("([\w.]+)"', joined))
    for key in sorted(asked - every):
        problems.append(f"clave de texto inexistente: {key}")

    quoted = set(re.findall(r'"([\w.]+)"', joined))
    templated = re.findall(r"\bt\(`([\w.]+)\.\$\{", joined)
    for key in sorted(every - quoted):
        if not any(key.startswith(f"{prefix}.") for prefix in templated):
            problems.append(f"texto traducido que nadie muestra: {key}")


def check_links(problems):
    for path, text in read(HTML).items():
        for href in re.findall(r'(?:href|src)="([^"]+)"', text):
            if href.startswith(("http", "#", "data:")) or href.endswith("/"):
                continue
            if not (path.parent / href).resolve().exists():
                problems.append(f"{path.relative_to(ROOT)}: {href} no existe")


def palettes():
    text = (ROOT / "assets/tokens.css").read_text(encoding="utf-8")
    dark_at = text.index(''':root[data-theme="dark"]''')
    def values(block):
        return dict(re.findall(r"(--[\w-]+)\s*:\s*(#[0-9A-Fa-f]{6})", block))
    light = values(text[text.index(":root{"):dark_at])
    return {"claro": light, "oscuro": {**light, **values(text[dark_at:])}}


def check_text_contrast(problems):
    for theme, palette in palettes().items():
        for label, ink, ground in TEXT_PAIRS:
            if ink not in palette or ground not in palette:
                problems.append(f"tema {theme}: falta {ink if ink not in palette else ground}")
                continue
            ratio = contrast(palette[ink], palette[ground])
            if ratio < MIN_CONTRAST:
                problems.append(
                    f"tema {theme}: {label} queda en {ratio:.2f}:1 ({ink} sobre {ground})")


def check_covers(problems):
    catalog = json.loads((ROOT / "data/catalog.json").read_text(encoding="utf-8"))
    credits = json.loads((ROOT / "data/credits.json").read_text(encoding="utf-8"))
    for item in catalog["items"]:
        cover = item["cover"]
        if not cover:
            continue
        if not (ROOT / cover).exists():
            problems.append(f"{item['slug']}: la portada {cover} no existe")
        credit = credits.get(item["slug"])
        if not credit:
            problems.append(f"{item['slug']}: la portada no tiene atribución")
            continue
        for field in ("subject", "author", "license", "source"):
            if not credit.get(field):
                problems.append(f"{item['slug']}: la atribución no dice {field}")
        ratio = contrast(item["coverInk"], item["coverBg"])
        if ratio < MIN_CONTRAST:
            problems.append(f"{item['slug']}: la etiqueta queda en {ratio:.2f}:1 sobre su portada")


def main():
    problems = []
    for check in (check_classes, check_icons, check_strings, check_links,
                  check_text_contrast, check_covers):
        check(problems)
    print(f"{len(CSS) + len(JS) + len(HTML)} archivos revisados, {len(problems)} problemas")
    for problem in problems:
        print(f"  {problem}")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
