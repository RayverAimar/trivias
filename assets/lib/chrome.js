import { h, icon, replace } from "./dom.js";
import { prefs, t, resolvedTheme, toggleTheme, setLang, nextLang } from "./prefs.js";

function iconButton({ name, label, onclick, size = 17 }) {
  return h("button", { class: "ghost-btn", type: "button", title: label, "aria-label": label, onclick },
    icon(name, { size, width: 1.9 }));
}

export function themeButton() {
  const dark = resolvedTheme() === "dark";
  return iconButton({
    name: dark ? "sun" : "moon",
    label: t(dark ? "nav.theme.toLight" : "nav.theme.toDark"),
    onclick: toggleTheme,
  });
}

export function langButton() {
  const target = nextLang();
  return h("button", {
    class: "ghost-btn ghost-btn-wide",
    type: "button",
    title: t("nav.language"),
    "aria-label": t("nav.language"),
    onclick: () => setLang(target),
  }, icon("globe", { size: 16, width: 1.9 }), h("span", { text: prefs.lang.toUpperCase() }));
}

export function homeLink(onclick) {
  return h("a", { class: "home", href: "../", onclick },
    icon("arrowLeft", { size: 16, width: 1.9 }),
    h("span", { class: "home-label", text: t("nav.home") }));
}

export function toolbar(...extra) {
  return h("div", { class: "toolbar" }, extra, langButton(), themeButton());
}

export function renderChrome(node, { left, right }) {
  return replace(node, h("div", { class: "topbar-inner" },
    h("div", { class: "topbar-left" }, left),
    h("div", { class: "topbar-right" }, right)));
}
