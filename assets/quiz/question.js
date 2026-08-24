import { h, icon, replace, stagger } from "../lib/dom.js";
import { t } from "../lib/prefs.js";
import { state, questionAt, questionCount, displayOrder, isLastQuestion } from "./state.js";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

export function optionLabel(item, index) {
  return item.opts?.[index]?.[0] || "";
}

function prompt(item) {
  return h("div", { class: "ask" },
    h("p", { class: "chip anim-fade" }, icon("book", { size: 14 }), h("span", { text: item.era })),
    h("h1", { class: "question anim-rise", text: item.q, tabindex: "-1" }));
}

function optionButton(item, dataIndex, slot, onPick) {
  const button = h("button", {
    class: "option",
    type: "button",
    "data-index": String(dataIndex),
    onclick: () => onPick(dataIndex),
  },
    h("span", { class: "option-key", text: LETTERS[slot] }),
    h("span", { class: "option-body" },
      h("span", { class: "option-text", text: optionLabel(item, dataIndex) })));
  button.style.setProperty("--i", slot);
  return button;
}

export function renderQuestion(host, { onPick }) {
  const item = questionAt(state.index);

  const options = h("div", {
    class: "opts stagger",
    role: "group",
    "aria-label": t("quiz.progress", { done: state.index + 1, total: questionCount() }),
  }, displayOrder(state.index).map((dataIndex, slot) => optionButton(item, dataIndex, slot, onPick)));

  const answers = h("div", { class: "answers" }, options,
    h("p", { class: "foot", text: t("quiz.oneShot") }));

  replace(host, h("div", { class: "qa" }, prompt(item), answers));
}

export function revealAnswer(host, chosen, { onAdvance }) {
  const item = questionAt(state.index);

  for (const button of host.querySelectorAll(".option")) {
    const dataIndex = Number(button.dataset.index);
    const isRight = dataIndex === item.a;
    button.disabled = true;
    button.classList.add("answered", isRight ? "right" : dataIndex === chosen ? "wrong" : "muted");

    const body = button.querySelector(".option-body");
    if (isRight || dataIndex === chosen) {
      button.classList.add("anim-pop");
      body.append(h("span", { class: "verdict" },
        icon(isRight ? "check" : "cross", { size: 14, width: isRight ? 2.6 : 2.4 }),
        h("span", { text: t(isRight ? "quiz.correct" : "quiz.yours") })));
    }
    const note = item.opts?.[dataIndex]?.[1];
    if (note) body.append(h("span", { class: "option-note", text: note }));
  }

  const answers = host.querySelector(".answers");
  answers.querySelector(".foot")?.remove();

  if (item.why) {
    answers.append(h("section", { class: "callout anim-rise" },
      h("p", { class: "callout-head" }, icon("info", { size: 15 }), h("span", { text: t("quiz.why") })),
      h("p", { class: "callout-body", text: item.why })));
  }

  const next = h("button", { class: "btn btn-block", id: "advance", type: "button", onclick: onAdvance },
    h("span", { text: t(isLastQuestion() ? "quiz.finish" : "quiz.next") }),
    icon("arrowRight", { size: 18 }));
  answers.append(h("div", { class: "action-bar" }, next));
  return next;
}
