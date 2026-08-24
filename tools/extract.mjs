// Extracts questions, copy and palette from the standalone HTML files in src/
// into data/*.json. Run once during the migration; kept in the repo as the
// record of how the data was derived.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const SRC = new URL("../src/", import.meta.url).pathname;
const OUT = new URL("../data/", import.meta.url).pathname;

const grab = (re, s, name, file) => {
  const m = s.match(re);
  if (!m) throw new Error(`${file}: could not find ${name}`);
  return m[1];
};

// Slices an array literal by balancing brackets from the first "[".
function sliceArray(src, startToken, file) {
  const at = src.indexOf(startToken);
  if (at < 0) throw new Error(`${file}: could not find ${startToken}`);
  let i = src.indexOf("[", at), depth = 0, inStr = null;
  for (let j = i; j < src.length; j++) {
    const c = src[j], prev = src[j - 1];
    if (inStr) { if (c === inStr && prev !== "\\") inStr = null; continue; }
    if (c === '"' || c === "'" || c === "`") { inStr = c; continue; }
    if (c === "[") depth++;
    else if (c === "]") { depth--; if (depth === 0) return src.slice(i, j + 1); }
  }
  throw new Error(`${file}: unterminated array`);
}

function sliceFunction(src, name, file) {
  const at = src.indexOf(`function ${name}`);
  if (at < 0) throw new Error(`${file}: could not find function ${name}`);
  let i = src.indexOf("{", at), depth = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === "{") depth++;
    else if (src[j] === "}") { depth--; if (depth === 0) return src.slice(at, j + 1); }
  }
  throw new Error(`${file}: unterminated function ${name}`);
}

const files = readdirSync(SRC).filter(f => f.endsWith(".html")).sort();
const manifest = [];

for (const file of files) {
  const html = readFileSync(join(SRC, file), "utf8");
  const slug = file.replace(/^trivia_/, "").replace(/\.html$/, "").replace(/_/g, "-");

  const questions = eval(sliceArray(html, "const Q = [", file));
  const n = questions.length;

  const rankFor = eval(`(${sliceFunction(html, "rankFor", file)})`);
  // Rebuilds the score tiers by probing every reachable score.
  const ranks = [];
  for (let s = n; s >= 0; s--) {
    const [label, note] = rankFor(s);
    const last = ranks[ranks.length - 1];
    if (last && last.label === label && last.note === note) last.min = s;
    else ranks.push({ min: s, label, note });
  }

  const perfect = (html.match(/p\.textContent = "([^"]+)";/) || [, null])[1];

  const rootBlock = grab(/:root\{([\s\S]*?)\n  \}/, html, ":root", file);
  const vars = Object.fromEntries(
    [...rootBlock.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)].map(m => [m[1], m[2].trim()])
  );

  const record = {
    slug,
    title: grab(/<title>([^<]+)<\/title>/, html, "title", file).trim(),
    eyebrow: grab(/<p class="eyebrow">([\s\S]*?)<\/p>/, html, "eyebrow", file).trim(),
    headingHtml: grab(/<h1>([\s\S]*?)<\/h1>/, html, "h1", file).trim(),
    intro: grab(/<p class="sub">([\s\S]*?)<\/p>/, html, "sub", file).trim(),
    perfectNote: perfect,
    ranks: ranks.reverse(),
    questions: questions.map(q => ({ era: q.era, q: q.q, a: q.a, why: null, opts: q.opts })),
  };

  writeFileSync(join(OUT, `${slug}.json`), JSON.stringify(record, null, 2) + "\n");
  manifest.push({ slug, title: record.title, count: n, vars });
  console.log(`${slug}: ${n} questions, ${ranks.length} tiers`);
}

writeFileSync(join(OUT, "_raw-vars.json"), JSON.stringify(manifest, null, 2) + "\n");
