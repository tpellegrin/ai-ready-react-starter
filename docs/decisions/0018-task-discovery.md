# 0018 — Finding a solution from a task

## Status

Accepted (2026-12)

## Decision

`pnpm catalog --task "<words>"` answers a task in ordinary words with the
approved way to do it: an import or a command, a tested example, what is
handled, what is left to decide, how to test it, and when it is the wrong
choice. Two layers:

- **Facts** come from the source, as before (`scripts/lib/catalog.mjs`:
  exports, public props, usages, stories, tests). `pnpm catalog <name>` and its
  JSON are unchanged.
- **Judgment** is a small curated list (`scripts/catalog/capabilities.mjs`):
  tasks, the words people use for them, and what to say. It also covers what is
  not a component: form helpers, queries, recipes, commands, and what is
  deliberately missing ("charts: not included; often enough …").

The search is deterministic and local. The name of a thing ("a navbar") is
looked up; any other question is compared by words (synonyms, a light stemmer,
rare words count more). A name that only a building block has ("a checkbox")
shows the facts about that block. An answer it is not certain about is marked as
a suggestion, and a search that finds nothing says so and exits with 1.

## Why

The right component existed and agents still rebuilt it, because finding it
needed its name. Alternatives considered:

- **Embeddings or a model:** a service or a download, results that change, and
  no way to test a promise. Whoever asks is usually a model already: it needs a
  short, true list more than a clever search.
- **Generating the descriptions from JSDoc:** the source says what a component
  is, not when to choose it, and nothing at all about commands and recipes.
- **A page of documentation:** has to be known and read first, and drifts.

## What the search can and cannot do

Measured with questions that had never been used to adjust it, written by the
author of the list (so probably kinder than reality):

| Set      | Right answer first | Among the first three | Certain: right / wrong |
| -------- | ------------------ | --------------------- | ---------------------- |
| First    | 56 of 71           | not recorded          | not recorded           |
| Second   | 30 of 48           | not recorded          | not recorded           |
| Third    | 20 of 43           | 26 of 43              | not recorded           |
| Fourth   | 40 of 52           | 44 of 52              | not recorded           |
| Fifth    | 37 of 49           | 38 of 49              | not recorded           |
| Sixth    | 26 of 50           | 42 of 50              | 20 / 5 with the next   |
| Seventh  | 24 of 50           | 30 of 50              |                        |
| Eighth   | 50 of 59           | 54 of 59              | 33 / 4                 |
| Ninth    | 51 of 62           | 58 of 62              | 41 / 6                 |
| Tenth    | 51 of 65           | 59 of 65              | 32 / 2                 |
| Eleventh | 76 of 110          | 96 of 110             | 31 / 2                 |

The sixth and seventh describe a situation ("until when is the offer valid"),
the next three ask for something, briefly ("load more"), the last names a thing
("a table skeleton", "an error banner"). After each set its misses were added to
the vocabulary, so the regression set (`scripts/catalog/search-cases.json`: all
of it passes) says that nothing got worse, **not** how good the search is.

It only knows words; whoever asks understands them. So the search has to know
when it does not know. Unless it is certain, it prints the closest entries
**and the whole list**, one screen. A certain answer that is wrong hides that
list, which makes it the one mistake that matters. That mistake was common, and
the first seven sets did not show it, because nobody asked anything plain.

**Plain requests.** "Edit a customer", every usual verb with every usual noun: of
504 such requests 333 got a certain answer, and 169 of those were wrong. The
example in `AGENTS.md` was one of them. Since then an answer is certain only if
**one** phrase of the entry says about the same, by more than one word or by the
very word that was asked for, and the entry knows most of the question. Now 421
get a certain answer; one differs from what the test expected ("enter a price"
leads to the currency field). Of 468 requests with other verbs and mostly unknown
nouns, 45 answers were certain and right and 3 certain and wrong.

**Names.** A label is no description, and comparing words is a bad way to look
one up: "data table" led to uploading files. Of the component names in MUI, Ant
Design, shadcn/ui and Bootstrap, 98 are things that exist here; "add a …" led
straight to 17 of them. Now every entry has `names`, and 86 of the 98 do. More
names alone would not have helped with the next library: of 91 names from GOV.UK,
Carbon, Polaris and PrimeReact, 21 led straight to the answer at first. So:

- What people put around a name is ignored ("how do I build our own …
  component"), and so are spelling, endings ("uploader") and parts that go by
  several words (modal and popup, input and field).
- A name may begin a question ("a navbar with our logo") or end a compound
  ("skeleton loader").
- If two entries have a name, or the other words clearly say something else ("a
  form to upload a file"), both come first and neither is recommended.

That makes 55 of the 91, and one certain answer that differs from the
expectation ("order list", which is a list of orders here, not a component).
Names stay out of the comparison of words: with them, both got worse.

The lists also showed what had no entry: "error page" and "error boundary" were
in the code and "analytics" was not, and none of the three got an answer.

Known misses: "a sticky header" and "a sort dropdown" are not certain and show
the wrong entry first; "a color picker for the label" is certain although there
is no color picker.

## Consequences

- Every recommendation is checked in the project it is given in: imports are
  public exports, files, headings and package scripts exist, and the advertised
  commands are run (`pnpm gen:check`).
- Examples get copied, so compiling is not enough: `examples.test.tsx` uses each
  of them once, the way its comments say, and fails for one without a check. When
  it was written, the dialog example could not be used with the form example (no
  values to edit, no way to close or to say that it is saving). What no test
  sees is how an example looks: render a new one and look at it.
- An entry names what it `needs`. Where an adoption removed that, the search
  says "not part of this product" instead of advertising it.
- The plain requests are tests, and so are the names of the component libraries
  and every question the documentation asks. A phrase made of ignored words only,
  and the same words in two entries, are refused.
- A new shared capability is not finished before it has an entry; a question
  that found the wrong thing becomes a case.

## Change guidance

An entry needs `names` (what the thing is called, here and in other component
libraries) and `phrases` (sentences people would say). Add words to `phrases`
first, because they belong to one entry; a synonym only when it holds for every
entry. Keep entries short: they are read by people in a hurry.
