import { h, icon } from "../lib/dom.js";
import { t } from "../lib/prefs.js";
import { renderChrome, homeLink, toolbar } from "../lib/chrome.js";
import { clock, pad2 } from "../lib/format.js";
import { state, questionCount, currentStreak, elapsedMs } from "./state.js";

const STREAK_FROM = 3;

function quizTitle() {
  return h("span", { class: "topbar-title" },
    h("span", { class: "brand-dot" }),
    h("span", { class: "topbar-name", text: state.data ? state.data.name : "" }));
}

export function renderTopbar(host, { onLeave, counters = true } = {}) {
  const done = state.view === "report";
  const streak = done ? 0 : currentStreak();

  renderChrome(host, {
    left: [homeLink(onLeave), h("span", { class: "topbar-sep" }), quizTitle()],
    right: counters
      ? [
        h("span", { class: "timer", title: t("report.time") },
          icon("clock", { size: 15, width: 1.9 }),
          h("span", { id: "timer-value", text: clock(elapsedMs()) })),
        h("span", { class: "score-chip", title: t("quiz.score", { n: state.hits }) },
          icon("check", { size: 14, width: 2.6 }),
          h("b", { text: String(state.hits) })),
        streak >= STREAK_FROM && h("span", {
          class: "streak-chip anim-pop",
          title: t("quiz.streak", { n: streak }),
        }, icon("bolt", { size: 13, width: 2 }), h("b", { text: String(streak) })),
        h("span", {
          class: "step",
          text: done
            ? t("report.complete")
            : t("quiz.progress", { done: pad2(state.index + 1), total: pad2(questionCount()) }),
        }),
        toolbar(),
      ]
      : [toolbar()],
  });
}

export function paintClock() {
  const node = document.getElementById("timer-value");
  if (node) node.textContent = clock(elapsedMs());
}

export function bumpScore(good) {
  const chip = document.querySelector(good ? ".score-chip" : ".step");
  if (!chip) return;
  chip.classList.remove("anim-pop");
  // Reading the offset forces the restart of an animation that is already applied.
  void chip.offsetWidth;
  chip.classList.add("anim-pop");
}
