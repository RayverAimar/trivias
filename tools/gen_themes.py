"""Generate assets/themes/<slug>.css: only the brand tokens.

Structure, type and the right/wrong colors live in tokens.css and are shared,
so a new trivia needs nothing but a hue. Each hue is pushed until it clears
4.5:1 against the paper it will sit on, once for light and once for dark.
"""

import colorsys
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIGHT_BG = (0xF7, 0xF8, 0xF7)
DARK_BG = (0x13, 0x12, 0x15)

BRANDS = {
    "piedra-filosofal": "#d9ac48",
    "camara-secreta": "#8fc04f",
    "prisionero-de-azkaban": "#d0a851",
    "prisionero-de-azkaban-volumen-2": "#7fb4d6",
    "caliz-de-fuego": "#5cc2e0",
    "orden-del-fenix": "#e08bb4",
    "misterio-del-principe": "#4fbcae",
    "reliquias-de-la-muerte": "#a89878",
    "el-principito": "#4E8CB8",
    "coraline": "#e0ac3c",
    "bts-armys-antiguas": "#a289f0",
    "bts-volumen-2": "#8f7ae8",
    "5sos": "#E2574C",
}


def hex_to_rgb(value):
    value = value.lstrip("#")
    return tuple(int(value[i : i + 2], 16) for i in (0, 2, 4))


def rgb_to_hex(rgb):
    return "#" + "".join(f"{max(0, min(255, round(c))):02X}" for c in rgb)


def luminance(rgb):
    def channel(c):
        c /= 255
        return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4

    r, g, b = (channel(c) for c in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a, b):
    la, lb = sorted((luminance(a), luminance(b)))
    return (lb + 0.05) / (la + 0.05)


def at_lightness(rgb, lightness, saturation=None):
    h, _, s = colorsys.rgb_to_hls(*[c / 255 for c in rgb])
    return tuple(
        c * 255
        for c in colorsys.hls_to_rgb(
            h, lightness, saturation if saturation is not None else s
        )
    )


def readable(rgb, background, target=4.6, step=-0.01):
    lightness = colorsys.rgb_to_hls(*[c / 255 for c in rgb])[1]
    for _ in range(120):
        candidate = at_lightness(rgb, lightness)
        if contrast(candidate, background) >= target:
            return candidate
        lightness = min(0.98, max(0.02, lightness + step))
    return at_lightness(rgb, 0.5)


def palette(brand, background, dark):
    accent = readable(brand, background, step=0.01 if dark else -0.01)
    accent_l = colorsys.rgb_to_hls(*[c / 255 for c in accent])[1]
    return {
        "accent": rgb_to_hex(accent),
        "accent-strong": rgb_to_hex(
            at_lightness(
                accent,
                min(0.94, accent_l + 0.12) if dark else max(0.06, accent_l - 0.10),
            )
        ),
        "accent-soft": rgb_to_hex(
            at_lightness(brand, 0.10 if dark else 0.93, 0.38 if dark else None)
        ),
    }


out = ROOT / "assets" / "themes"
out.mkdir(parents=True, exist_ok=True)
report = {}

for slug, hex_brand in BRANDS.items():
    brand = hex_to_rgb(hex_brand)
    light = palette(brand, LIGHT_BG, dark=False)
    dark = palette(brand, DARK_BG, dark=True)
    cover = {
        "cover-bg": rgb_to_hex(at_lightness(brand, 0.10)),
        "cover-ink": rgb_to_hex(at_lightness(brand, 0.78)),
    }

    def block(values, indent="  "):
        return "\n".join(f"{indent}--{k}:{v};" for k, v in values.items())

    css = f""":root{{
{block({**light, **cover})}
}}

:root[data-theme="dark"]{{
{block(dark)}
}}

@media (prefers-color-scheme:dark){{
  :root:not([data-theme="light"]){{
{block(dark, "    ")}
  }}
}}
"""
    (out / f"{slug}.css").write_text(css, encoding="utf-8")
    report[slug] = (
        light["accent"],
        contrast(hex_to_rgb(light["accent"]), LIGHT_BG),
        dark["accent"],
        contrast(hex_to_rgb(dark["accent"]), DARK_BG),
    )

for slug, (la, lc, da, dc) in report.items():
    print(f"{slug:24s} light {la} {lc:.2f}:1   dark {da} {dc:.2f}:1")
