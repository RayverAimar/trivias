import { LANGUAGES, FALLBACK, translate } from "./i18n.js";

const KEYS = { theme: "trivias.theme", lang: "trivias.lang" };
const listeners = new Set();

function readStore(key) {
  // Private windows and blocked site data make this throw, not just return null.
  try { return localStorage.getItem(key); } catch { return null; }
}

function writeStore(key, value) {
  try { localStorage.setItem(key, value); } catch { /* preference stays for this view only */ }
}

function initialTheme() {
  const stored = readStore(KEYS.theme);
  return stored === "light" || stored === "dark" ? stored : "system";
}

function initialLang() {
  const fromUrl = new URLSearchParams(location.search).get("lang");
  if (LANGUAGES.includes(fromUrl)) return fromUrl;
  const stored = readStore(KEYS.lang);
  if (LANGUAGES.includes(stored)) return stored;
  const preferred = (navigator.languages || [navigator.language || ""])
    .map(tag => String(tag).slice(0, 2).toLowerCase())
    .find(tag => LANGUAGES.includes(tag));
  return preferred || FALLBACK;
}

export const prefs = {
  theme: initialTheme(),
  lang: initialLang(),
};

export function t(key, vars) {
  return translate(prefs.lang, key, vars);
}

export function resolvedTheme() {
  if (prefs.theme !== "system") return prefs.theme;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function apply() {
  const root = document.documentElement;
  if (prefs.theme === "system") root.removeAttribute("data-theme");
  else root.dataset.theme = prefs.theme;
  root.lang = prefs.lang;
}

function emit(what) {
  apply();
  for (const listener of listeners) listener(what);
}

export function onPrefsChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function toggleTheme() {
  prefs.theme = resolvedTheme() === "dark" ? "light" : "dark";
  writeStore(KEYS.theme, prefs.theme);
  emit("theme");
}

export function setLang(lang) {
  if (!LANGUAGES.includes(lang) || lang === prefs.lang) return;
  prefs.lang = lang;
  writeStore(KEYS.lang, lang);
  emit("lang");
}

export function nextLang() {
  const at = LANGUAGES.indexOf(prefs.lang);
  return LANGUAGES[(at + 1) % LANGUAGES.length];
}

matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  if (prefs.theme === "system") emit("theme");
});

apply();
