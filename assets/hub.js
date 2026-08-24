import { h, icon, replace } from "./lib/dom.js";
import { prefs, t, onPrefsChange } from "./lib/prefs.js";
import { pick, FALLBACK } from "./lib/i18n.js";
import { renderChrome, toolbar } from "./lib/chrome.js";
import { allHistory } from "./lib/history.js";

const topbar = document.getElementById("topbar");
const main = document.getElementById("main");

const REPO = "https://github.com/RayverAimar/trivias";
const filters = { collection: "all", query: "" };
let catalog = null;
let history = {};

const nameOf = item => pick(item.name, prefs.lang);
const blurbOf = item => pick(item.blurb, prefs.lang);
const untranslated = item =>
  prefs.lang !== FALLBACK && !catalog.translated[prefs.lang]?.includes(item.slug);
const collectionName = id => {
  const found = catalog.collections.find(c => c.id === id);
  return found ? pick(found.name, prefs.lang) : id;
};

function matches(item) {
  if (filters.collection !== "all" && item.collection !== filters.collection) return false;
  if (!filters.query) return true;
  const needle = filters.query.toLowerCase();
  return `${nameOf(item)} ${blurbOf(item)} ${collectionName(item.collection)}`
    .toLowerCase().includes(needle);
}

function chrome() {
  renderChrome(topbar, {
    left: [
      h("span", { class: "topbar-title" },
        h("span", { class: "brand-dot" }),
        h("span", { class: "topbar-name", text: t("site.name") })),
    ],
    right: [toolbar()],
  });
}

function counts() {
  const questions = catalog.items.reduce((sum, item) => sum + item.count, 0);
  return [
    [String(catalog.items.length), t("hub.trivias")],
    [String(questions), t("hub.questions")],
    [String(catalog.collections.length), t("hub.collections")],
  ].map(([value, label]) => h("div", { class: "count-item" },
    h("p", { class: "count-value", text: value }),
    h("p", { class: "count-label", text: label })));
}

function filterButton(id, label, count) {
  return h("button", {
    class: "filter",
    type: "button",
    "aria-pressed": String(filters.collection === id),
    onclick: () => { filters.collection = id; paint(); },
  }, h("span", { text: label }), h("span", { class: "count", text: String(count) }));
}

function searchField() {
  const input = h("input", {
    type: "search",
    value: filters.query,
    placeholder: t("hub.search"),
    "aria-label": t("hub.search"),
    oninput: event => { filters.query = event.target.value; paintGrid(); },
  });
  return h("label", { class: "field" }, icon("search", { size: 16, width: 1.9 }), input);
}

function doneBadge(item) {
  const seen = history[item.slug];
  if (!seen) return null;
  const label = seen.attempts > 1
    ? t("hub.doneTimes", { n: seen.attempts, hits: seen.best, total: seen.total || item.count })
    : t("hub.doneOnce", { hits: seen.best, total: seen.total || item.count });
  return h("span", { class: "card-done", title: label, "aria-label": label },
    icon("check", { size: 13, width: 3 }));
}

function card(item, position) {
  const cover = h("div", { class: "card-cover" },
    item.cover && h("img", { class: "card-blur", src: item.cover, alt: "", "aria-hidden": "true", loading: "lazy" }),
    item.cover && h("img", { class: "card-art", src: item.cover, alt: "", loading: "lazy" }),
    h("span", { class: "card-tag", text: collectionName(item.collection) }),
    doneBadge(item));

  const link = h("a", {
    class: "card",
    href: `play/?t=${encodeURIComponent(item.slug)}`,
    style: `--accent:${item.accent};--cover-bg:${item.coverBg};--cover-ink:${item.coverInk}`,
  }, cover, h("div", { class: "card-body" },
    h("p", { class: "card-title", text: nameOf(item) }),
    h("p", { class: "card-note", text: blurbOf(item) }),
    h("div", { class: "card-meta" },
      h("span", { class: "dot" }),
      h("span", { text: t("hub.count", { n: item.count }) }),
      h("span", { class: "sep", text: "·" }),
      h("span", { text: t("hub.minutes", { n: item.minutes }) }),
      untranslated(item) && h("span", { class: "sep", text: "·" }),
      untranslated(item) && h("span", { text: t("hub.onlyEs") }))));

  link.style.setProperty("--i", position);
  return link;
}

function paintGrid() {
  const grid = document.getElementById("grid");
  const visible = catalog.items.filter(matches);
  if (!visible.length) {
    replace(grid, h("div", { class: "empty panel" },
      h("p", { class: "empty-title", text: t("hub.empty.title") }),
      h("p", { class: "card-note", text: t("hub.empty.note") }),
      h("button", {
        class: "btn btn-ghost", type: "button",
        onclick: () => { filters.collection = "all"; filters.query = ""; paint(); },
      }, h("span", { text: t("hub.clear") }))));
    return;
  }
  replace(grid, visible.map((item, i) => card(item, i)));
}

function paint() {
  chrome();
  const byCollection = id => catalog.items.filter(item => item.collection === id).length;

  replace(main,
    h("header", { class: "masthead" },
      h("div", { class: "masthead-text" },
        h("h1", { text: t("site.name") }),
        h("p", { class: "lede", text: t("site.lede") })),
      h("div", { class: "counts" }, counts())),

    h("div", { class: "filterbar" },
      h("div", { class: "filters" },
        filterButton("all", t("hub.all"), catalog.items.length),
        catalog.collections.map(c => filterButton(c.id, pick(c.name, prefs.lang), byCollection(c.id)))),
      searchField()),

    h("div", { class: "grid stagger", id: "grid" }),

    h("section", { class: "how" },
      h("p", { class: "label", text: t("hub.how") }),
      [1, 2, 3].map(n => h("p", { class: "how-item" },
        h("b", { text: t(`hub.how.${n}.title`) }), " ", t(`hub.how.${n}.note`)))),

    h("footer", { class: "sitefoot" },
      h("p", { class: "card-note", text: t("foot.note") }),
      h("nav", { class: "footlinks" },
        h("a", { href: "credits/", text: t("foot.credits") }),
        h("a", { href: REPO, target: "_blank", rel: "noopener", text: t("foot.source") }))));

  paintGrid();
}

onPrefsChange(() => { if (catalog) paint(); });

(async () => {
  try {
    catalog = await (await fetch("data/catalog.json")).json();
    history = allHistory();
  } catch {
    replace(main, h("p", { class: "lede", text: t("error.load") }));
    return;
  }
  paint();
})();
