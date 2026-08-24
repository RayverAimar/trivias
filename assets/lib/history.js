const KEY = "trivias.history";

// Attempt counts live in the browser, so a viewer who clears their site data
// clears this too. Making it tamper-proof would need accounts on a server.
function read() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function write(value) {
  try {
    localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    /* the report still renders, the count just will not be remembered */
  }
}

export function historyFor(slug) {
  const entry = read()[slug];
  if (!entry || typeof entry !== "object") return null;
  const attempts = Number.isInteger(entry.attempts) ? entry.attempts : 0;
  if (attempts < 1) return null;
  return {
    attempts,
    best: Number.isInteger(entry.best) ? entry.best : 0,
    total: Number.isInteger(entry.total) ? entry.total : 0,
    at: entry.at || null,
  };
}

export function allHistory() {
  const store = read();
  return Object.fromEntries(
    Object.keys(store)
      .map(slug => [slug, historyFor(slug)])
      .filter(([, entry]) => entry),
  );
}

export function recordAttempt(slug, hits, total) {
  const store = read();
  const previous = store[slug] || {};
  const attempts = (Number.isInteger(previous.attempts) ? previous.attempts : 0) + 1;
  store[slug] = {
    attempts,
    best: Math.max(hits, Number.isInteger(previous.best) ? previous.best : 0),
    total,
    at: Date.now(),
  };
  write(store);
  return attempts;
}
