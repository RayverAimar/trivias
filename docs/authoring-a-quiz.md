# Authoring a quiz

This is the working procedure for adding a quiz to the collection. It covers how
to research the subject, how to write questions that do not leave doubt, and how
to register the files so the site picks them up.

The rule everything else follows: **a wrong answer has to teach something.** A
player who picked an option believed it. Telling them "that does not appear" ends
the conversation without settling anything.

## 1. Pick the subject and the scope

- **One subject per quiz**, narrow enough that 20 questions can cover its spine.
  "Harry Potter" is too wide; "The Chamber of Secrets" is right. "5 Seconds of
  Summer" works because the band's discography is small enough to hold.
- **20 questions** is the standard length (~9 minutes). 10 is acceptable for a
  short subject.
- **Decide the canon and say it in `intro`.** If the book and the film disagree,
  state which one wins. Half the difficulty of a good question comes from that
  boundary being explicit.

## 2. Research before writing

Never write a question from memory alone. Memory is where plausible-but-wrong
facts come from, and a wrong answer key is the one mistake that destroys trust in
the whole quiz.

**Order of sources, best first:**

1. **The primary work.** The book, the album, the film. For a book, the chapter;
   for a discography, the release itself.
2. **Wikipedia in English**, and specifically its discography, album and
   member pages rather than the main article — they carry exact dates, labels
   and chart positions in tables.
3. **Official chart bodies** for anything about positions or certifications:
   ARIA (Australia), Official Charts (UK), Billboard (US).
4. **Fan wikis** only to find out *what* to verify. They are useful for spotting
   the well-known trivia of a fandom, and unreliable for the detail itself.

**Rules while researching:**

- **Write the date, not "around".** "September 2013" beats "shortly after the
  debut". Precision is what makes a note teach.
- **Cross-check any number** — chart position, week count, certification — in a
  second source before it becomes an answer key.
- **Distrust the neat explanation.** Acronyms, name origins and "the meaning
  behind" facts are where fandoms invent the most. If the band said the name was
  arbitrary, the arbitrary answer is the correct one, and the elaborate story is
  the distractor.
- **Note the common mistake.** The best distractor is not invented, it is the
  thing people actually believe: the director everyone credits, the album a song
  nearly belongs to, the member who almost did the thing.

## 3. Write the questions

### The question

- One fact per question, phrased so there is exactly one defensible answer.
- End with a question mark, and keep it under about 90 characters so it does not
  wrap to three lines on a phone.
- `era` is the section, chapter or period the question sits in. It shows as a
  chip above the question, so it must **not** give the answer away — check that
  the label does not repeat a word from the correct option.

### The options

- Four options. The engine shuffles them at runtime, so **never write "the first
  option" or "the one above"** in any note or explanation.
- Make wrong options *real*: something from the same world, at a different
  moment. "Grimmauld Place 12" works as a distractor because it is a real address
  from the series, just from the fifth book.
- Do not stack three obvious throwaways against one right answer. If a player
  can pick correctly without knowing the subject, the question is decoration.

### The notes

Every option carries a note, wrong ones included, and every note answers two
things: **what that option actually is**, and **why it does not answer this
question**.

```
bad   "La 12"  →  "No existe en la historia."
good  "La 12"  →  "Gringotts numera sus bóvedas, pero esa no aparece: las que
                   se nombran en el libro son la 687 y la 713."
```

`tools/weak_notes.py <slug>` lists the notes too short to carry an explanation.
A note that only negates ("it does not appear", "nothing to do with it") should
be rewritten before the quiz ships.

### The explanation

`why` is the consolidated paragraph shown after answering and again in the final
review. Two to four sentences, in this shape:

1. State the correct answer and the fact that settles it.
2. Explain why the most tempting distractor is tempting, and where it actually
   belongs.
3. Where useful, add the consequence — why this detail matters later in the
   story or the career.

That third move is what turns a quiz into something worth playing twice.

### The verdict tiers

Five tiers, themed to the subject, with `min` values spread across the range
(0 / 7 / 11 / 15 / 18 for a 20-question quiz). Each tier gets a `label` (the
name) and a `note` (one sentence describing that result). The highest `min` must
never exceed the number of questions or the tier is unreachable.

`perfectNote` is shown only on a flawless round. It must not be empty.

## 4. Language

Content is written in **neutral Spanish**: `tienes`, `sabes`, `recuerdas`, never
`tenés`, `sabés`, `acordás`. Code, comments and documentation are in English.

The English version of a quiz is a **separate file with identical structure**:
same number of questions, same `a` index, same number of options, same `min`
values. Names go to their original English forms (Wormtail, not Colagusano;
S.P.E.W., not P.E.D.D.O.), and where a joke depends on Spanish, adapt it and say
so in the explanation rather than translating it literally.

## 5. Register the files

```bash
# 1. Write the questions
data/es/<slug>.json
data/en/<slug>.json     # optional; untranslated quizzes fall back with a notice

# 2. Register the brand hue
tools/gen_themes.py     # add "<slug>": "#RRGGBB" to BRANDS

# 3. Register the catalogue entry
tools/gen_catalog.py     # add the bilingual name and blurb to ENTRIES

# 4. Drop the cover artwork in, and credit it
assets/img/covers/<slug>.jpg
data/credits.json        # what it is, who holds the rights, the basis, the source

# 5. Regenerate
python3 tools/gen_themes.py
python3 tools/gen_catalog.py
```

The cover is picked up by filename, so no code change registers it. It is shown
whole rather than cropped, so a portrait book cover and a square album sleeve
both work. `gen_catalog.py` refuses to build a cover with no entry in
`data/credits.json`.

**A cover must not answer a question.** It is seen on the home page before the
round starts, so a photograph of the city the band formed in gives away the
question that asks it. Check the cover against the question list, not just
against the subject.

The hue can be any colour with character: `gen_themes.py` pushes it darker or
lighter until it clears 4.5:1 against the background it will sit on, once for the
light theme and once for the dark one, so an unreadable colour is impossible to
ship.

## 6. Check before shipping

```bash
python3 tools/check_quizzes.py <slug>  # the content
python3 tools/check_assets.py          # the front-end, including the cover
python3 tools/weak_notes.py <slug>     # notes too short to teach anything
python3 -m http.server 4173            # then play the whole thing once
```

`check_quizzes.py` catches what a machine can see: an answer index out of range,
a score tier that cannot be reached, an empty `perfectNote`, a chapter label that
gives the answer away, a note that only negates, a note that refers to an
option's position (the engine shuffles them), a quiz missing from the catalogue
or without a theme, and any drift between the Spanish and English versions.
Run it with no arguments to check every quiz.

It cannot read meaning, so play it end to end and look for:

- **An answer key that is wrong.** The one unrecoverable error, and the one no
  script can catch.
- **Two defensible answers.** If you hesitate, a player will too.
- **A question that reads as three throwaways plus the answer.**
- **A distractor nobody would ever pick.**

## Reference: the file shape

```json
{
  "slug": "my-quiz",
  "name": "Short name for the top bar and the cards",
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
      "why": "Why the correct one is correct, why the tempting one is tempting, and what it leads to.",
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

`a` is the index of the correct option in this array, before shuffling.
