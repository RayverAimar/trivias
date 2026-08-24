import { h, icon, replace, stagger } from "../lib/dom.js";
import { t } from "../lib/prefs.js";
import { clock, percent, seconds, pad2 } from "../lib/format.js";
import { recordAttempt, historyFor } from "../lib/history.js";
import { state, questionAt, questionCount, bestStreak, tierFor } from "./state.js";
import { optionLabel } from "./question.js";
import { shareTrigger } from "./share-modal.js";

const COUNT_UP_STEPS = 14;
const COUNT_UP_TICK = 45;
let countUpTimer = null;

function countUp(node, to) {
  clearInterval(countUpTimer);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !to) {
    node.textContent = pad2(to);
    return;
  }
  const steps = Math.min(to, COUNT_UP_STEPS);
  let step = 0;
  countUpTimer = setInterval(() => {
    step++;
    node.textContent = pad2(Math.round((to * step) / steps));
    if (step >= steps) clearInterval(countUpTimer);
  }, COUNT_UP_TICK);
}

function statTile(name, label, value) {
  return h("div", { class: "stat" },
    h("p", { class: "stat-head" }, icon(name, { size: 14 }), h("span", { text: label })),
    h("p", { class: "stat-value", text: value }));
}

function reviewCard({ index, picked }) {
  const item = questionAt(index);
  const row = (kind, mark, width, which) => h("p", { class: `review-row ${kind}` },
    icon(mark, { size: 17, width }),
    h("span", {}, h("b", { text: optionLabel(item, which) }),
      item.opts[which][1] ? ` — ${item.opts[which][1]}` : ""));

  return h("li", { class: "review-card" },
    h("div", { class: "review-q" },
      h("span", { class: "review-num", text: pad2(index + 1) }),
      h("h3", { class: "review-text", text: item.q })),
    h("div", { class: "review-rows" },
      row("bad", "cross", 2.4, picked),
      row("good", "check", 2.6, item.a)),
    item.why && h("p", { class: "review-why", text: item.why }));
}

function resultCard(count, scoreNode, perfect) {
  const tier = tierFor(state.hits);
  return h("section", { class: `result panel${perfect ? " is-perfect" : ""}` },
    h("div", { class: "result-main" },
      h("p", { class: "score" }, scoreNode, h("span", { class: "score-total", text: `/ ${pad2(count)}` })),
      h("div", { class: "rank" },
        h("h1", { class: "rank-label", text: tier.label }),
        h("p", { class: "rank-note", text: tier.note })),
      shareTrigger()),
    stagger(h("div", { class: "stats stagger" },
      statTile("clock", t("report.time"), clock(state.elapsed)),
      statTile("percent", t("report.accuracy"), percent(state.hits, count)),
      statTile("bars", t("report.perQuestion"), seconds(state.elapsed / 1000 / count)),
      statTile("bolt", t("report.streak"), String(bestStreak())))));
}

function answerStrip() {
  return h("section", { class: "byq" },
    h("p", { class: "label", text: t("report.byQuestion") }),
    h("div", { class: "track track-tall" },
      state.outcomes.map((good, i) => h("span", {
        class: `seg ${good ? "hit" : "miss"}`,
        title: `${i + 1} · ${t(good ? "quiz.correct" : "quiz.yours")}`,
      }))));
}

function attemptLine(slug, count) {
  const history = historyFor(slug);
  const repeated = history && history.attempts > 1;
  return h("p", { class: "attempt" },
    h("span", { text: t("report.attempt", { n: state.attempt }) }),
    repeated && h("span", { class: "sep", text: "·" }),
    repeated && h("span", { text: t("report.best", { hits: history.best, total: count }) }));
}

export function renderReport(host, slug, { onRestart }) {
  const count = questionCount();
  const misses = state.missed.length;
  const perfect = !misses;
  if (state.attempt === null) state.attempt = recordAttempt(slug, state.hits, count);

  const scoreNode = h("span", { class: "score-hit", text: pad2(0) });
  const report = h("div", { class: "report stagger" }, resultCard(count, scoreNode, perfect), answerStrip());

  if (perfect) {
    report.append(h("p", { class: "perfect" },
      icon("check", { size: 20, width: 2.6 }),
      h("span", { text: state.data.perfectNote || "" })));
  } else {
    report.append(
      h("div", { class: "review-head" },
        h("h2", { class: "review-title", text: t("report.review") }),
        h("p", { class: "review-sub",
          text: t(misses === 1 ? "report.reviewNote.one" : "report.reviewNote", { n: misses }) })),
      h("ul", { class: "review" }, state.missed.map(reviewCard)));
  }

  report.append(
    attemptLine(slug, count),
    h("div", { class: "actions" },
      h("button", { class: "btn", type: "button", onclick: onRestart },
        icon("replay", { size: 17 }), h("span", { text: t("report.again") })),
      h("a", { class: "btn btn-ghost", href: "../", text: t("report.others") })));

  replace(host, stagger(report));
  countUp(scoreNode, state.hits);
  return perfect;
}
