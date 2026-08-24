const KEY = "trivias.run";

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "null");
  } catch {
    return null;
  }
}

function write(value) {
  try {
    localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    /* the round still works, it just will not survive a reload */
  }
}

export function shuffled(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Answers are recorded against the original indexes, never the shuffled ones, so
// a saved round survives a reshuffle.
export function makeOrder(questions) {
  return questions.map(question => shuffled(question.opts.map((_, i) => i)));
}

export function save(slug, state) {
  write({
    slug,
    at: Date.now(),
    index: state.index,
    hits: state.hits,
    answered: state.answered,
    elapsed: state.elapsed,
    outcomes: state.outcomes,
    missed: state.missed,
    order: state.order,
  });
}

export function load(slug, questionCount) {
  const stored = read();
  if (!stored || stored.slug !== slug) return null;
  if (!Array.isArray(stored.order) || stored.order.length !== questionCount) return null;
  if (!Number.isInteger(stored.index) || stored.index < 0 || stored.index >= questionCount) return null;
  if (stored.index === 0 && stored.answered === null) return null;
  return stored;
}

export function clear(slug) {
  const stored = read();
  if (!stored || stored.slug === slug) write(null);
}
