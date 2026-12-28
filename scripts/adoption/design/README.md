# Image-guided composition: demonstrations

Two complete runs of [compose-from-images](../../../docs/recipes/compose-from-images.md),
replayed by `pnpm adopt:check --scenario design` in an adopted copy (demo
and reference code removed; `scripts/lib/design/proof.mjs`):

| Task               | References                                                         | Built                                                                                 |
| ------------------ | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| `expense-overview` | two hand-drawn wireframes: the page, and the add dialog after Save | the Expenses page: totals, a URL status filter, four list states, an add-expense form |
| `pricing`          | high-fidelity exports: desktop (scale 1), phone (scale 2), a crop  | the public Pricing page: three plans, billing period, calls to action                 |

## What is here

| Folder         | Contents                                                                                                                                                           |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `tasks/`       | each task's references and the plan written from them ([expense-overview](tasks/expense-overview/plan.json), [pricing](tasks/pricing/plan.json))                   |
| `files/`       | product code on top of the generated code (feature, components, pages, unit tests, e2e journeys), validated only inside the adopted copy                           |
| `copy/`        | the pages' copy in every locale, merged into the copy's locales                                                                                                    |
| `overlay.json` | generator commands, and the sha256 of every generated file the product code replaces or removes: a template change fails the scenario and names the file to review |
| `sources/`     | what the reference images were drawn from, for provenance only (re-rendering gives identical images)                                                               |
| `evidence/`    | renders from the demonstration run, below                                                                                                                          |

## Provenance and limits

The reference images are original work made for this repository (MIT, like
the rest): SVG wireframes drawn with a pencil filter and handwriting fonts,
and an HTML/CSS mock with its own look (Helvetica, a blue accent), each
rendered once in Chromium. They were made before any page code and are not
screenshots of the implementation. The same agent drew and then
interpreted them, so this proves the workflow and its tooling end to end,
not how well an agent reads unfamiliar images.

## Evidence index

From the runs on the agent's machine (Chromium, macOS); every CI run of the
`design` scenario uploads its own reports as the `adoption-design` artifact.
The "after" images are from the last run below, each at the viewport its
capture asks for. Mechanical results come from `pnpm design capture`;
observations are the agent's, recorded in each plan's `review`; no person has
reviewed the designs (`review.human`: not-reviewed).

Runs, in order, for both tasks:

1. `initial`: the first render. Mechanical failures exposed two wrong
   locators in the plans (a `status` region has no name from its text; the
   RadioGroup is a `radiogroup`, not a `group`) and three measurement rules
   in the tooling that failed correct layouts (block elements measured at
   full width, a badge sitting on its card's border, sideways relations
   between elements on different rows). The plans and the tooling were
   fixed, with tests; the pages were not touched.
2. `remeasured` (pricing: `remeasured-2`, after the third tooling fix):
   the same pages, all mechanical checks passing.
3. `round-1` (content and major layout) and `round-2` (spacing and
   details): the corrections below.
4. `adoption-check`, for release 1.0.0-rc.2: the shared components had
   changed, so both pages were compared with their references again. That
   also showed two differences the first rounds had overlooked. It is the best
   verified run for both, and what the scenario repeats every time.

### Expenses (sketch)

| Round | Seen in the render vs the sketch                                                           | Change                                            |
| ----- | ------------------------------------------------------------------------------------------ | ------------------------------------------------- |
| 1     | rows loose: the "Meals · date" line ~30 px below the description (default heading margins) | details grouped under the description, no margins |
| 1     | phone: summary tiles wrap two plus one; the plan assumes one per row                       | one column on phones, three above                 |
| 2     | the status filter is a short pill without a chevron; the sketch shows a regular select     | default control size                              |
| 2     | the empty Amount field shows nothing; the sketch shows "$"                                 | formatted placeholder `$0.00`                     |
| 3     | the add button is beside the intro; the sketch has it on the row of the heading            | `PageHeader`, which has a place for actions       |
| 3     | only the text under an empty field is red; the sketch draws the field in red, too          | a frame in the error color, in every shared field |
| 3     | tiles and rows are grey areas; the sketch outlines them                                    | white cards with a fine line, in every `CardBase` |

Before round 1 and after round 3, desktop:
![Expenses before round 1](evidence/expense-desktop-before.png)
![Expenses after round 3](evidence/expense-desktop-after.png)

Phone (assumed layout, no reference), 390×844 at scale 2: the first and
last screenshot of the layout's content area, then the dialog after Save
with empty fields (compared with the second sketch):
![Expenses on a phone after round 3](evidence/expense-mobile-after.png)
![Expenses on a phone after round 3, scrolled to the end](evidence/expense-mobile-after-end.png)
![Add expense dialog with validation errors](evidence/expense-validation-after.png)

Documented deviations: the sticky note's "hardcode the totals" is not
followed, error messages are the shared ones, dates follow the locale.
Remaining: the column is wider and starts at the page's left edge like every
signed-in page (the sketch centers it), larger type in the medium Select, rows
~13 px taller.

### Pricing (high-fidelity)

| Round | Seen in the render vs the export                                                             | Change                                                                       |
| ----- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| 1     | the lead ~40 px under the heading, plan names far above their descriptions (heading margins) | no heading margins in the hero and cards                                     |
| 2     | after round 1 the plans start ~80 px higher than in the export                               | section spacing raised to the largest spacer; still ~55 px higher (accepted) |
| 3     | "Contact sales" is a link that looks like plain text; the export has a third button          | `ButtonLink` for all three calls to action                                   |

The first version of the page was for signed-out visitors only (`guest`), so
signing in made it disappear. It is `public` now, like any pricing page.

Before round 1, from the first tooling version, which grew the 1280×800
viewport to 856 px (kept as recorded; not evidence of 1280×800):
![Pricing before round 1](evidence/pricing-desktop-before.png)

After round 3 at 1280×800, and on a phone at 390×844, scale 2: the first and
last screenshot (the ones between are in the run):
![Pricing after round 3](evidence/pricing-desktop-after.png)
![Pricing on a phone after round 3](evidence/pricing-mobile-after.png)
![Pricing on a phone after round 3, scrolled to the end](evidence/pricing-mobile-after-end.png)

Documented deviations: radios instead of the segmented billing control,
theme colors and type instead of the blue accent and Helvetica, a
theme-colored brand mark. Remaining: the
export's 36–48 px rhythm exceeds the largest spacer (32 px), pill-shaped
buttons, a medium-weight heading.
