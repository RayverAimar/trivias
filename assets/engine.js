import { h, icon, replace, toTop, transition } from "./lib/dom.js";
import { prefs, t, onPrefsChange } from "./lib/prefs.js";
import { FALLBACK } from "./lib/i18n.js";
import { renderChrome, homeLink, toolbar } from "./lib/chrome.js";
import { confirmDialog, banner } from "./lib/dialog.js";
import { makeOrder, save, load, clear } from "./lib/run.js";
import {
  state, questionAt, questionCount, isLastQuestion,
  inProgress, resetRun, restoreRun, scoreAnswer,
} from "./quiz/state.js";
import { buildTrack, clearTrack, markAnswered, markCurrent } from "./quiz/progress.js";
import { renderTopbar, paintClock, bumpScore } from "./quiz/topbar.js";
import { optionLabel, renderQuestion, revealAnswer } from "./quiz/question.js";
import { renderReport } from "./quiz/report.js";

const OPTION_KEYS = new Map(
  ["A", "B", "C", "D", "E", "F"].flatMap((letter, i) => [[letter, i], [String(i + 1), i]]),
);
const BUZZ_RIGHT = 18;
const BUZZ_WRONG = [12, 40, 12];
const BUZZ_DONE = 24;
const BUZZ_PERFECT = [20, 60, 20, 60, 30];

const topbar = document.getElementById("topbar");
const progress = document.getElementById("progress");
const stage = document.getElementById("stage");
const say = document.getElementById("say");

const slug = new URLSearchParams(location.search).get("t") || "";
const validSlug = /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug);

let translatedLanguages = null;
let ticker = null;
let leaving = false;

function buzz(pattern) {
  if (navigator.vibrate) navigator.vibrate(pattern);
}

// The outcome is announced on its own, because a live region around the whole
// screen would read the question and all four options back on every change.
function announce(message) {
  say.textContent = message;
}

function startClock() {
  if (state.startedAt) return;
  state.startedAt = Date.now();
  ticker = setInterval(paintClock, 1000);
  paintClock();
}

function stopClock() {
  if (state.startedAt) state.elapsed += Date.now() - state.startedAt;
  state.startedAt = null;
  clearInterval(ticker);
  ticker = null;
}

// The clock measures the round, not the wall, so a tab left in the background
// stops counting: the elapsed time is printed on a shareable card.
function onVisibilityChange() {
  if (state.view !== "question") return;
  if (document.hidden) stopClock();
  else startClock();
}

function persist() {
  if (inProgress()) save(slug, state);
  else clear(slug);
}

function chrome() {
  renderTopbar(topbar, { onLeave: confirmLeave, counters: state.view !== "resume" });
}

function showQuestion() {
  transition(() => {
    state.view = "question";
    state.answered = null;
    announce("");
    renderQuestion(stage, { onPick: answer });
    chrome();
    markCurrent();
    languageNotice();
    startClock();
    stage.querySelector(".question")?.focus({ preventScroll: true });
  });
}

function answer(chosen) {
  if (state.answered !== null) return;
  const good = scoreAnswer(chosen);
  buzz(good ? BUZZ_RIGHT : BUZZ_WRONG);
  markAnswered(state.index, good);
  showAnswer(chosen);
  bumpScore(good);
  const item = questionAt(state.index);
  announce(good
    ? t("a11y.right", { answer: optionLabel(item, item.a) })
    : t("a11y.wrong", { chosen: optionLabel(item, chosen), answer: optionLabel(item, item.a) }));
  persist();
}

function showAnswer(chosen) {
  const next = revealAnswer(stage, chosen, { onAdvance: advance });
  chrome();
  next.focus({ preventScroll: true });
}

function advance() {
  state.index++;
  if (state.index < questionCount()) {
    showQuestion();
    persist();
    toTop();
  } else {
    showReport();
  }
}

function showReport() {
  stopClock();
  clear(slug);
  transition(() => {
    state.view = "report";
    const perfect = renderReport(stage, slug, { onRestart: confirmRestart });
    chrome();
    markCurrent();
    buzz(perfect ? BUZZ_PERFECT : BUZZ_DONE);
    announce(t("a11y.done", { hits: state.hits, total: questionCount() }));
    document.title = t("report.title", {
      hits: String(state.hits).padStart(2, "0"),
      total: String(questionCount()).padStart(2, "0"),
      name: state.data.name,
    });
  });
  toTop();
}

function showResume(stored) {
  state.view = "resume";
  clearTrack(progress);
  chrome();
  replace(stage, banner({
    title: t("quiz.resume.title"),
    body: t("quiz.resume.body", { done: stored.index + 1, total: questionCount(), hits: stored.hits }),
    primary: t("quiz.resume.continue"),
    secondary: t("quiz.resume.fresh"),
    onPrimary: () => startRound(stored),
    onSecondary: () => startRound(null),
  }));
  languageNotice();
}

function startRound(stored) {
  if (stored) restoreRun(stored);
  else {
    clear(slug);
    resetRun(makeOrder(state.data.questions));
  }
  state.view = "question";
  buildTrack(progress);
  renderQuestion(stage, { onPick: answer });
  // A round saved mid-answer comes back with the answer already revealed, so the
  // score is never counted twice for the same question.
  if (state.answered !== null) showAnswer(state.answered);
  else chrome();
  markCurrent();
  languageNotice();
  startClock();
}

async function confirmRestart() {
  const ok = await confirmDialog({
    title: t("quiz.restart.title"),
    body: t("quiz.restart.body"),
    cancel: t("quiz.restart.cancel"),
    confirm: t("quiz.restart.confirm"),
  });
  if (!ok) return;
  stopClock();
  clear(slug);
  resetRun(makeOrder(state.data.questions));
  document.title = state.data.title;
  state.view = "question";
  buildTrack(progress);
  showQuestion();
  toTop();
}

async function confirmLeave(event) {
  if (!inProgress()) return;
  event.preventDefault();
  persist();
  const ok = await confirmDialog({
    title: t("quiz.leave.title"),
    body: t("quiz.leave.body", { done: state.index + 1, total: questionCount() }),
    cancel: t("quiz.leave.stay"),
    confirm: t("quiz.leave.go"),
  });
  if (!ok) return;
  leaving = true;
  location.href = "../";
}

function languageNotice() {
  document.getElementById("lang-notice")?.remove();
  if (state.translated) return;
  stage.prepend(h("p", { class: "notice anim-fade", id: "lang-notice" },
    icon("globe", { size: 15 }), h("span", { text: t("quiz.untranslated") })));
}

function fail(message) {
  state.view = "error";
  document.title = t("error.title");
  replace(stage, h("div", { class: "qa" },
    h("div", { class: "ask" },
      h("h1", { class: "question", text: t("error.title") }),
      h("p", { class: "rank-note", text: message }),
      h("a", { class: "btn", href: "../", style: "align-self:flex-start", text: t("error.back") }))));
  renderChrome(topbar, { left: [homeLink()], right: [toolbar()] });
}

function loadTheme(name) {
  return new Promise(resolve => {
    const link = h("link", { rel: "stylesheet", href: `../assets/themes/${name}.css` });
    // A missing theme must not block the exam; the default tokens still work.
    link.onload = link.onerror = () => resolve();
    document.head.append(link);
  });
}

async function fetchQuiz(lang) {
  const response = await fetch(`../data/${lang}/${slug}.json`);
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

async function knownLanguages() {
  if (translatedLanguages) return translatedLanguages;
  try {
    const catalog = await (await fetch("../data/catalog.json")).json();
    translatedLanguages = catalog.translated || {};
  } catch {
    translatedLanguages = {};
  }
  return translatedLanguages;
}

async function loadQuiz() {
  const available = (await knownLanguages())[prefs.lang];
  const lang = !available || available.includes(slug) ? prefs.lang : FALLBACK;
  for (const attempt of [lang, FALLBACK]) {
    try {
      state.data = await fetchQuiz(attempt);
      state.translated = attempt === prefs.lang;
      return true;
    } catch {
      continue;
    }
  }
  return false;
}

function repaint() {
  if (state.view === "report") showReport();
  else if (state.view === "resume") showResume(load(slug, questionCount()) || state);
  else if (state.answered !== null) {
    renderQuestion(stage, { onPick: answer });
    showAnswer(state.answered);
    markCurrent();
    languageNotice();
  } else {
    showQuestion();
  }
}

function onKeyDown(event) {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (document.querySelector(".dialog-veil")) return;
  const tag = document.activeElement?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA") return;
  if (state.view !== "question") return;

  if (state.answered === null) {
    const slot = OPTION_KEYS.get(event.key.toUpperCase());
    const buttons = stage.querySelectorAll(".option");
    if (slot !== undefined && buttons[slot]) {
      event.preventDefault();
      buttons[slot].click();
    }
    return;
  }
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    document.getElementById("advance")?.click();
  }
}

function guardUnload(event) {
  if (leaving || !inProgress()) return;
  persist();
  event.preventDefault();
  // Browsers show their own wording; the value only marks the intent.
  event.returnValue = t("quiz.unload");
}

async function boot() {
  if (!validSlug) return fail(t("error.badLink"));
  if (!(await loadQuiz())) return fail(t("error.notFound", { slug }));

  await loadTheme(slug);
  document.title = state.data.title;

  document.addEventListener("keydown", onKeyDown);
  document.addEventListener("visibilitychange", onVisibilityChange);
  window.addEventListener("beforeunload", guardUnload);

  const stored = load(slug, questionCount());
  if (stored) showResume(stored);
  else startRound(null);
}

onPrefsChange(async what => {
  if (!state.data) return;
  if (what === "lang" && !(await loadQuiz())) return;
  repaint();
});

boot();
