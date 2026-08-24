export const state = {
  data: null,
  translated: true,
  order: [],
  index: 0,
  hits: 0,
  answered: null,
  outcomes: [],
  missed: [],
  startedAt: null,
  elapsed: 0,
  view: "loading",
  attempt: null,
};

export const questionAt = i => state.data.questions[i];
export const questionCount = () => state.data.questions.length;
export const displayOrder = i => state.order[i] || questionAt(i).opts.map((_, n) => n);
export const isLastQuestion = () => state.index === questionCount() - 1;

const lastAnsweredIndex = () => (state.answered === null ? state.index - 1 : state.index);

export function currentStreak() {
  let run = 0;
  for (let i = lastAnsweredIndex(); i >= 0; i--) {
    if (state.outcomes[i] !== true) break;
    run++;
  }
  return run;
}

export function bestStreak() {
  let best = 0;
  let run = 0;
  for (const good of state.outcomes) {
    run = good ? run + 1 : 0;
    if (run > best) best = run;
  }
  return best;
}

export function tierFor(score) {
  return state.data.ranks.reduce((best, tier) => (score >= tier.min ? tier : best), state.data.ranks[0]);
}

export function inProgress() {
  return state.view === "question" && (state.index > 0 || state.answered !== null);
}

export function elapsedMs() {
  return state.elapsed + (state.startedAt ? Date.now() - state.startedAt : 0);
}

export function resetRun(order) {
  Object.assign(state, {
    order,
    index: 0,
    hits: 0,
    answered: null,
    outcomes: [],
    missed: [],
    startedAt: null,
    elapsed: 0,
    attempt: null,
  });
}

export function restoreRun(stored) {
  Object.assign(state, {
    order: stored.order,
    index: stored.index,
    hits: stored.hits,
    answered: stored.answered ?? null,
    outcomes: stored.outcomes || [],
    missed: stored.missed || [],
    elapsed: stored.elapsed || 0,
    startedAt: null,
    attempt: null,
  });
}

export function scoreAnswer(chosen) {
  const item = questionAt(state.index);
  const good = chosen === item.a;
  state.answered = chosen;
  state.outcomes[state.index] = good;
  if (good) state.hits++;
  else state.missed.push({ index: state.index, picked: chosen });
  return good;
}
