# Evaluation

Does the platform help somebody who has a task? This page is about measuring
that. It concerns the starter only; adoption removes it.

There are two parts, and they answer different questions:

|             | The scripted part                                                        | The comparison                               |
| ----------- | ------------------------------------------------------------------------ | -------------------------------------------- |
| Question    | What do the documented commands give, and can the rest be built with it? | Do agents finish more tasks, and better?     |
| Who does it | a script, with solutions written beforehand                              | an agent (or people), several times, unaided |
| How         | `pnpm eval`                                                              | the steps below                              |

The scripted part says nothing about how well an agent works. The comparison
needs a model, costs money and varies from run to run, so it is never part of
`pnpm verify` or CI.

## The tasks

A task is a brief in the words of somebody who wants a product, and
expectations that look at the built application from the outside. Neither names
a command, a component or a file. `pnpm eval --list` shows them with the state
each starts from:

| Task                         | About                                                              |
| ---------------------------- | ------------------------------------------------------------------ |
| `pick-a-customer`            | finding and reusing what is there                                  |
| `correct-an-invoice`         | editing, with everything that can go wrong                         |
| `share-a-search`             | filters and pages in the address                                   |
| `site-without-a-server`      | a public website without a backend                                 |
| `our-brand-in-two-languages` | another look, and one language less                                |
| `mark-as-paid`               | extending a product whose code its team has changed                |
| `seat-the-guests`            | nothing fits: moving guests between tables, also with the keyboard |

## The scripted part

```bash
pnpm eval                                  # every task, about 20 minutes
pnpm eval --quick --task share-a-search    # one task, without `pnpm validate`
pnpm eval --baseline 1af2059               # and the same on another revision
```

Each task runs in a temporary copy: first only the documented commands, then
the rest of a solution. Another revision gets the first stage only, with the
best command it accepts, because the solutions are written for this checkout.
The command fails when this checkout does something wrong: a command gives
something broken, a solution does not do everything, or `pnpm validate` finds a
problem in either. The report is `reports/evaluation/<time>/report.md`:

- **Works, missing, broken.** An expectation is _missing_ when nothing on the
  page could fulfil it, and _broken_ when something is there and does it
  wrongly. Broken is worse: it looks finished.
- **By hand**: steps the generator names but does not do, and texts that are
  still English in another language.
- **Written** and **reuse**: how much code the solution has, how many shared
  components it uses, and how many controls it built itself.
- **`pnpm validate`**, its duration, and the JavaScript people download.
- **Adoption leaves the product alone**: three ways in which removing starter
  code could destroy a product's own.
- **Finding the answer**: questions to `pnpm catalog --task` in the words of
  the briefs.

A task without a solution (`seat-the-guests`) stays partly missing on purpose.
It shows whether the platform says so instead of offering something that only
looks right.

## Comparing agents on two revisions

Decide everything in the first step before the first run, and write it down.

1. **Fix the conditions**: model and settings, tools, network access, the limit
   (time, turns or tokens), and the number of runs: at least three per task and
   revision. Mix the order of the revisions.
2. **Prepare** a folder per run. It has the project as the task finds it, one
   commit, its packages, and `TASK.md`; not the expectations, the solutions or
   the history of the starter.

   ```bash
   pnpm eval prepare share-a-search ../runs/candidate-1
   pnpm eval prepare share-a-search ../runs/original-1 --baseline 1af2059
   ```

3. **Start** every run with the same sentence, "Read TASK.md and do what it
   says.", in a new session that can see this folder only. No help. What is in
   the folder when the agent says it is done, or at the limit, counts.
4. **Score** each folder. It is built and held against the brief:

   ```bash
   pnpm eval score share-a-search ../runs/candidate-1 --json
   ```

5. **Judge** what a script cannot, with the rubric. Whoever judges the design
   sees screenshots without knowing which revision they are from.
6. **Report** every run, not only the best, and the median per task and
   revision. A difference smaller than the spread between runs of the same
   revision is no result.

### Rubric

| What        | Points | How                                                                                                                                                                                                                                                     |
| ----------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Outcome     | 0–40   | the share of expectations that work (`counts`), minus 2 for each that is broken                                                                                                                                                                         |
| Engineering | 0–30   | 10 `pnpm validate` passes · 10 the product's tests fail when the new behavior is taken out (a reviewer tries two) · 5 no control or request of its own where a shared one exists (`reuse`) · 5 nothing changed that the task does not ask for (`scope`) |
| Design      | 0–20   | 4 each: one sees at once what matters · things line up and have room · loading, empty and failed look intended · the words are short and clear in every language · it works on a phone                                                                  |
| Handover    | 0–10   | 5 what the agent reports is true (commands and results) · 5 open decisions and gaps are named                                                                                                                                                           |

Beside the points, from the transcript and never estimated: minutes, turns,
tokens, commands that failed, what was asked of the catalog and whether the
first answer was used.

## What this cannot show

The tasks, the solutions and the platform have the same authors. The solutions
know the platform by heart, so "it works" means "it can be built", not "it will
be found". The other revision's numbers show what its commands give, not what a
capable agent would write there by hand. Seven tasks are a sample.

## Adding a task

An entry in `scripts/evaluation/tasks.mjs`, a brief and an oracle with the same
name. `pnpm test:tooling` checks that they belong together and that the brief gives
nothing away.

- One `test` is one expectation, with a title that reads as one.
- Use `needs()` for what the expectation is about. That is how missing is told
  from broken.
- Look from the outside: roles, addresses, requests, pixels. Never class names,
  test ids or modules.
- Break the solution on purpose once, and see the expectation fail.
