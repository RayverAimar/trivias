import { t, prefs, resolvedTheme } from "../lib/prefs.js";
import { clock, seconds, percent } from "../lib/format.js";
import { state, questionCount, bestStreak, tierFor } from "./state.js";

const SIZE = 1080;
const FRAME = 56;
const PAD = 72;
const INNER = SIZE - (FRAME + PAD) * 2;
const LEFT = FRAME + PAD;
const DISPLAY = "'Bricolage Grotesque', system-ui, sans-serif";
const BODY = "'Instrument Sans', system-ui, sans-serif";
const STORE_KEY = "trivias.cardTheme";

const alpha = (hex, a) => `${hex}${Math.round(a * 255).toString(16).padStart(2, "0")}`;

function themeColor(name, fallback) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

// The first palette reads live tokens so a viewer in light mode gets a light card.
const platformInk = light => (light ? "#14171A" : "#F6F5F2");

export const PALETTES = [
  {
    id: "platform",
    build: () => {
      const light = resolvedTheme() === "light";
      return {
        backdrop: themeColor("--bg-alt", light ? "#EFF1F0" : "#0B0C0E"),
        panel: themeColor("--surface", light ? "#FFFFFF" : "#181A1F"),
        ink: themeColor("--fg", platformInk(light)),
        accent: themeColor("--accent", light ? "#8E6B1E" : "#E3B44F"),
        right: themeColor("--right", light ? "#2E6B4C" : "#5FBE8C"),
        wrong: themeColor("--wrong", light ? "#B23A2B" : "#E9736B"),
      };
    },
  },
  {
    id: "light",
    build: () => ({
      backdrop: "#E9E9E5",
      panel: "#FFFFFF",
      ink: "#14171A",
      accent: themeColor("--accent", "#8E6B1E"),
      right: "#2E6B4C",
      wrong: "#B23A2B",
    }),
  },
  {
    id: "brand",
    build: () => ({
      backdrop: "#0B0C0E",
      panel: themeColor("--cover-bg", "#191C1F"),
      ink: "#F6F5F2",
      accent: themeColor("--cover-ink", "#E8E4DA"),
      right: "#5FBE8C",
      wrong: "#E9736B",
    }),
  },
  {
    id: "midnight",
    build: () => ({
      backdrop: "#04060C",
      panel: "#0D1320",
      ink: "#EAF1FF",
      accent: "#7FA9FF",
      right: "#5FD3A6",
      wrong: "#FF8A8A",
    }),
  },
  {
    id: "ember",
    build: () => ({
      backdrop: "#100A0A",
      panel: "#1D1413",
      ink: "#FAF0E8",
      accent: "#F2A65A",
      right: "#79C48C",
      wrong: "#EF7B6B",
    }),
  },
];

export function readPalette() {
  try {
    const stored = localStorage.getItem(STORE_KEY);
    return PALETTES.find(p => p.id === stored) ? stored : PALETTES[0].id;
  } catch {
    return PALETTES[0].id;
  }
}

export function writePalette(id) {
  try {
    localStorage.setItem(STORE_KEY, id);
  } catch {
    /* the choice just will not survive a reload */
  }
}

function wrap(ctx, text, maxWidth, maxLines) {
  const lines = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && line) {
      if (lines.length === maxLines - 1) break;
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
}

function paragraph(ctx, text, x, y, step, maxWidth, maxLines) {
  const rows = wrap(ctx, text, maxWidth, maxLines);
  rows.forEach((line, i) => ctx.fillText(line, x, y + i * step));
  return rows.length;
}

function label(ctx, text, x, y, color) {
  ctx.fillStyle = color;
  ctx.font = `600 22px ${BODY}`;
  ctx.letterSpacing = "2.4px";
  ctx.fillText(text.toUpperCase(), x, y);
  ctx.letterSpacing = "0px";
}

async function loadFonts() {
  if (!document.fonts) return;
  const faces = [`700 190px ${DISPLAY}`, `600 52px ${DISPLAY}`, `600 30px ${BODY}`, `600 22px ${BODY}`];
  await Promise.all(faces.map(face => document.fonts.load(face))).catch(() => {});
  await document.fonts.ready;
}

function drawRing(ctx, cx, cy, radius, ratio, accent, track) {
  ctx.lineWidth = 22;
  ctx.lineCap = "round";
  ctx.strokeStyle = track;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  if (ratio > 0) {
    ctx.strokeStyle = accent;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
    ctx.stroke();
  }
  ctx.lineCap = "butt";
}

function drawStrip(ctx, y, width, right, wrong) {
  const count = state.outcomes.length;
  const gap = count > 16 ? 6 : 9;
  const cell = (width - gap * (count - 1)) / count;
  state.outcomes.forEach((good, i) => {
    ctx.fillStyle = good ? right : wrong;
    ctx.beginPath();
    ctx.roundRect(LEFT + i * (cell + gap), y, cell, 26, Math.min(6, cell / 2));
    ctx.fill();
  });
}

function siteLabel() {
  const root = location.pathname.replace(/play\/?$/, "");
  return `${location.host}${root}`.replace(/\/$/, "");
}

export async function buildShareImage(paletteId = readPalette()) {
  await loadFonts();

  const palette = (PALETTES.find(p => p.id === paletteId) || PALETTES[0]).build();
  const { backdrop, panel, ink, accent, right, wrong } = palette;
  const dim = alpha(ink, 0.62);
  const faint = alpha(ink, 0.34);

  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");

  const count = questionCount();
  const tier = tierFor(state.hits);

  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, SIZE, SIZE);

  ctx.fillStyle = panel;
  ctx.beginPath();
  ctx.roundRect(FRAME, FRAME, SIZE - FRAME * 2, SIZE - FRAME * 2, 44);
  ctx.fill();

  const glow = ctx.createLinearGradient(SIZE, FRAME, FRAME, SIZE);
  glow.addColorStop(0, alpha(accent, 0.14));
  glow.addColorStop(0.55, alpha(accent, 0));
  ctx.fillStyle = glow;
  ctx.fill();

  ctx.strokeStyle = alpha(ink, 0.14);
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  label(ctx, t("site.name"), LEFT, FRAME + PAD + 20, accent);
  ctx.textAlign = "right";
  label(ctx, t("report.attempt", { n: state.attempt || 1 }), SIZE - LEFT, FRAME + PAD + 20, faint);
  ctx.textAlign = "left";

  ctx.fillStyle = ink;
  ctx.font = `600 54px ${DISPLAY}`;
  const nameLines = paragraph(ctx, state.data.name, LEFT, 268, 62, INNER, 2);

  const ringY = nameLines > 1 ? 520 : 486;
  const ringX = LEFT + 128;
  drawRing(ctx, ringX, ringY, 116, state.hits / count, accent, alpha(ink, 0.12));

  ctx.textAlign = "center";
  ctx.fillStyle = ink;
  ctx.font = `700 96px ${DISPLAY}`;
  ctx.fillText(String(state.hits), ringX, ringY + 12);
  ctx.fillStyle = dim;
  ctx.font = `600 34px ${DISPLAY}`;
  ctx.fillText(t("share.outOf", { n: count }), ringX, ringY + 60);
  ctx.textAlign = "left";

  const textX = ringX + 176;
  const textWidth = SIZE - LEFT - textX;
  ctx.fillStyle = accent;
  ctx.font = `600 48px ${DISPLAY}`;
  const rankLines = paragraph(ctx, tier.label, textX, ringY - 42, 56, textWidth, 2);
  ctx.fillStyle = dim;
  ctx.font = `400 29px ${BODY}`;
  paragraph(ctx, tier.note, textX, ringY - 42 + rankLines * 56 + 18, 40, textWidth, 4);

  const dividerY = 706;
  ctx.strokeStyle = alpha(ink, 0.12);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(LEFT, dividerY);
  ctx.lineTo(SIZE - LEFT, dividerY);
  ctx.stroke();

  const column = INNER / 3;
  [
    [t("report.time"), clock(state.elapsed)],
    [t("report.perQuestion"), seconds(state.elapsed / 1000 / count)],
    [t("report.streak"), String(bestStreak())],
  ].forEach(([name, value], i) => {
    label(ctx, name, LEFT + column * i, dividerY + 56, faint);
    ctx.fillStyle = ink;
    ctx.font = `600 46px ${DISPLAY}`;
    ctx.fillText(value, LEFT + column * i, dividerY + 110);
  });

  drawStrip(ctx, 872, INNER, right, wrong);

  ctx.fillStyle = faint;
  ctx.font = `500 25px ${BODY}`;
  ctx.fillText(siteLabel(), LEFT, 962);
  ctx.textAlign = "right";
  ctx.fillStyle = dim;
  ctx.fillText(percent(state.hits, count), SIZE - LEFT, 962);
  ctx.textAlign = "left";

  const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
  return { blob, canvas, filename: `${state.data.slug}-${state.hits}-${count}.png` };
}

export function swatchFor(paletteId) {
  const palette = (PALETTES.find(p => p.id === paletteId) || PALETTES[0]).build();
  return { panel: palette.panel, accent: palette.accent, backdrop: palette.backdrop };
}

export function shareUrl() {
  const url = new URL(location.href);
  url.searchParams.set("lang", prefs.lang);
  return url.toString();
}

export function shareText() {
  return t("share.text", {
    hits: state.hits,
    total: questionCount(),
    name: state.data.name,
    rank: tierFor(state.hits).label,
  });
}

export function canShareFile(file) {
  return Boolean(navigator.canShare && navigator.canShare({ files: [file] }));
}
