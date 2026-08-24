import { h, replace } from "./lib/dom.js";
import { prefs, t, onPrefsChange } from "./lib/prefs.js";
import { pick } from "./lib/i18n.js";
import { renderChrome, homeLink, toolbar } from "./lib/chrome.js";

const topbar = document.getElementById("topbar");
const main = document.getElementById("main");

let entries = [];

function row([slug, credit]) {
  return h("li", { class: "credit" },
    h("img", { src: `../${credit.cover}`, alt: "", loading: "lazy" }),
    h("div", { class: "credit-text" },
      h("p", { class: "credit-name", text: credit.name }),
      h("p", { class: "card-note", text: pick(credit.subject, prefs.lang) }),
      h("p", { class: "credit-meta" },
        h("span", { text: `${t("credits.author")}: ${credit.author}` }),
        h("span", { class: "sep", text: "·" }),
        h("span", { text: `${t("credits.license")}: ${credit.license}` }),
        h("span", { class: "sep", text: "·" }),
        h("a", { href: credit.source, target: "_blank", rel: "noopener", text: t("credits.view") }))),
  );
}

function paint() {
  document.title = `${t("credits.title")} · ${t("site.name")}`;
  document.documentElement.lang = prefs.lang;
  renderChrome(topbar, { left: [homeLink()], right: [toolbar()] });
  replace(main,
    h("header", { class: "masthead masthead-plain" },
      h("div", { class: "masthead-text" },
        h("h1", { text: t("credits.title") }),
        h("p", { class: "lede", text: t("credits.lede") }))),
    h("ul", { class: "credit-list" }, entries.map(row)));
}

onPrefsChange(paint);

(async () => {
  try {
    const [catalog, credits] = await Promise.all([
      (await fetch("../data/catalog.json")).json(),
      (await fetch("../data/credits.json")).json(),
    ]);
    const named = new Map(catalog.items.map(item => [item.slug, item]));
    entries = Object.entries(credits)
      .filter(([slug]) => named.get(slug)?.cover)
      .map(([slug, credit]) => [slug, {
        ...credit,
        name: pick(named.get(slug).name, prefs.lang),
        cover: named.get(slug).cover,
      }]);
  } catch {
    replace(main, h("p", { class: "lede", text: t("error.load") }));
    return;
  }
  paint();
})();
