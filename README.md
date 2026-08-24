# Trivias

A static collection of quizzes about books, film and music. One shot per
question, the explanation right after you answer, and a report with your time
and a verdict written for that quiz at the end.

Twelve quizzes, 230 questions, Spanish and English, light and dark. One engine:
a quiz contributes data and a brand hue, never its own logic.

![The home page: filters, search and one card per quiz](docs/media/home.jpg)

## How it works

**One shot per question.** Picking an option closes the question. There is no
retry inside a run, which is what makes the score mean something.

**Every option is explained, not just yours.** Answering opens all four with a
note on what each one actually is, followed by a paragraph on why the correct
answer is correct and why the most tempting distractor is tempting. A wrong
answer is supposed to teach; a note that only negates ("that does not appear")
is treated as a defect and fails the content checker.

![A question after answering: every option opened, with the reason behind each](docs/media/reveal.jpg)

**A report you can read and share.** Score, elapsed time, accuracy, seconds per
question, best streak, a green/red strip for the whole run, and a walkthrough of
every miss with your answer next to the right one. The result card can be
rendered to a 1080×1080 PNG and handed to the operating system's share sheet, in
one of five colour themes; the first follows the platform theme.

![The end-of-run report: score, time, per-question strip and the review](docs/media/report.jpg)

**It remembers, in the browser.** An unfinished run can be resumed, attempts are
counted per quiz, and a quiz you have completed at least once is marked on the
home page. All of it lives in `localStorage`: clearing site data clears it, and
there is no server to make it otherwise.

**Keyboard and motion.** `A`–`D` or `1`–`4` answer, `Enter` advances. Screen
changes crossfade through the View Transitions API where it exists, and every
animation is dropped under `prefers-reduced-motion`.

## Architecture

No build step, no dependencies, no framework. What is in the repository is what
is served: ES modules, plain CSS and JSON, loaded at runtime.

```
index.html                 Home: collection filters, search, quiz cards
play/index.html            Quiz screen. Reads ?t=<slug>
credits/index.html         Attribution for the cover artwork

assets/
  tokens.css               Type scale, radii, motion and the light + dark palettes
  components.css           Reusable components: button, chip, filter, card, option,
                           callout, stat, dialog, progress track, review card
  hub.css                  Home and credits layout
  quiz.css                 Quiz and report layout
  themes/<slug>.css        Brand hue for one quiz, in light and dark
  lib/
    dom.js                 h(), icon(), replace(), transition(), stagger()
    i18n.js                UI string catalogue, and pick() for bilingual fields
    prefs.js               Language and theme: read, persist, notify
    format.js              Clock, durations and percentages per language
    chrome.js              Top bar shared by every page
    dialog.js              Modal, confirmation and banner machinery
    run.js                 Round persistence and per-round option shuffling
    history.js             Attempt counts per quiz
  quiz/
    state.js               Run state and its selectors
    progress.js            The segment track above the question
    topbar.js              Clock, score chip and counters
    question.js            Question rendering and answer reveal
    report.js              End-of-run report
    share.js               Canvas share-card generation and its palettes
    share-modal.js         Share sheet, download and theme picker
  engine.js                Boot, clock, keyboard, persistence, orchestration
  hub.js                   Home page
  credits.js               Credits page
  img/covers/<slug>.jpg    Cover artwork

data/
  catalog.json             Bilingual metadata for the home page (generated)
  credits.json             Rights holder, use and source for each cover
  es/<slug>.json           Questions in Spanish
  en/<slug>.json           Questions in English

docs/authoring-a-quiz.md   How to research, write and register a quiz
tools/                     Generation and checking scripts
```

The CSS cascades in one direction: `tokens.css` defines the vocabulary,
`components.css` builds the components from it, the page stylesheets lay them
out, and a per-quiz theme file overrides nothing but the brand hue. Semantic
colours — right, wrong — are never the brand hue, so correctness never depends
on knowing the theme.

## Language and theme

The interface ships in Spanish and English. On a first visit the language
follows the browser or OS preference when it is one of the two and otherwise
falls back to Spanish; the choice is then remembered, and `?lang=es` / `?lang=en`
overrides it.

Quiz content lives in per-language directories. An untranslated quiz is played
in Spanish behind a visible notice while the rest of the interface still
switches. `data/catalog.json` records which quizzes exist in which language.

The theme follows the operating system by default and can be toggled, which is
then remembered.

## Adding a quiz

1. Write the questions as `data/es/<slug>.json`, and `data/en/<slug>.json` if it
   is translated:

```json
{
  "slug": "my-quiz",
  "name": "Short name for the top bar and the card",
  "title": "Title · what goes in the browser tab",
  "intro": "What it covers, and which canon wins.",
  "perfectNote": "Shown only on a flawless round.",
  "ranks": [
    { "min": 0,  "label": "Lowest tier",  "note": "One sentence." },
    { "min": 18, "label": "Highest tier", "note": "One sentence." }
  ],
  "questions": [
    {
      "era": "Section or chapter",
      "q": "The question?",
      "a": 2,
      "why": "Why the correct one is correct, why the tempting one is tempting.",
      "opts": [
        ["Option A", "What it actually is, and why it is not the answer here."],
        ["Option B", "What it actually is, and why it is not the answer here."],
        ["Option C", "The fact that settles it."],
        ["Option D", "What it actually is, and why it is not the answer here."]
      ]
    }
  ]
}
```

`a` is the index of the correct option *before* shuffling — the engine reorders
the options on every round, so no note may refer to a position. `ranks` runs
from low to high, the last tier reached wins, and the highest `min` must not
exceed the number of questions.

2. Register the brand hue in `tools/gen_themes.py` and the bilingual catalogue
   entry in `tools/gen_catalog.py`.

3. Regenerate and check:

```bash
python3 tools/gen_themes.py
python3 tools/gen_catalog.py
python3 tools/check_quizzes.py
python3 tools/check_assets.py
```

`gen_themes.py` walks each hue darker or lighter until it clears 4.5:1 against
the background it will sit on, once per theme, so a new quiz cannot introduce
unreadable text.

`docs/authoring-a-quiz.md` is the full procedure: where to research a subject,
how to write a question that leaves no doubt, and what to look for in a
play-through.

## Checks

Both scripts exit non-zero, so either can gate a commit.

`tools/check_quizzes.py` reads the content: an answer index out of range, an
unreachable score tier, an empty `perfectNote`, a chapter label that gives the
answer away, a note that only negates, a note that appeals to an option's
position, a quiz missing from the catalogue or without a theme, and any
structural drift between the Spanish and English versions.

`tools/check_assets.py` reads the front-end, which a static site otherwise fails
at silently: a class used in JavaScript with no rule behind it, a rule nobody
uses, a custom property read but never declared or declared and never read, an
icon that does not exist, a translation key missing from one language or
duplicated within one, a broken local link, and a cover whose title would fall
below 4.5:1 or that ships without attribution.

`tools/weak_notes.py <slug>` lists notes too short to carry an explanation, and
`tools/patch_data.py` applies reviewed edits by field path so a content rewrite
stays reviewable as a diff.

## Cover artwork

Each card shows the artwork of the work it quizzes — the book's cover, the
album's sleeve — reproduced at low resolution for identification only, whole
rather than cropped, over a blurred enlargement of itself. `gen_catalog.py`
picks up `assets/img/covers/<slug>.{jpg,png,webp,avif}` by convention, and
refuses to build a cover that has no entry in `data/credits.json`. `/credits/`
renders those entries: what the artwork is, who holds the rights, the basis for
its use here, and a link to the source. This project claims no rights over any
of it.

## Local development

Data is fetched at runtime and the code ships as ES modules, so opening the
files from disk will not work. Serve the directory:

```bash
python3 -m http.server 4173
# http://localhost:4173/
```

## Deployment

GitHub Pages, *Deploy from a branch*, branch `main`, folder `/ (root)`. There is
no build step; `.nojekyll` keeps Jekyll from processing the site.
