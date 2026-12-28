# Design a page from a brief

There is no screenshot, only a request in words. Decide what the page has to
do, compose it from what exists, then look at it. With screenshots or
sketches: [compose from images](compose-from-images.md). Never make up a
picture to have one to work from.

A routine page in a look that exists already needs four of the answers below
(audience, task, content, states), and nobody has to write them down. A new
kind of page, or a new brand, deserves all of them on file:

```bash
pnpm design init pricing --brief "People compare our two plans and choose one"
```

That writes `design/pricing/plan.json` with the questions open.
`pnpm design check pricing --ready` tells you what is still unanswered.

## 1. Decide

| Question    | A good answer                                                                                                 |
| ----------- | ------------------------------------------------------------------------------------------------------------- |
| `audience`  | A situation, not a persona: who, on which device, what they know, what they fear.                             |
| `task`      | One sentence, one verb. Two tasks are two pages, or one of them is smaller.                                   |
| `content`   | The order, most important first. Real words and figures; what is missing is a question to the person.         |
| `direction` | Three words that exclude something, and what it must not be mistaken for. "Modern and clean" decides nothing. |
| `type`      | Which typeface does which job, and how far apart the sizes are. Far apart gives hierarchy, close gives calm.  |
| `layout`    | Width of a line, the columns, the rhythm between parts, and the one thing that breaks them on purpose.        |
| `density`   | Daily tools: much on one screen, little decoration. A first visit: one thought per screen.                    |
| `phone`     | What changes besides stacking: what goes first, what is left out, what needs another form (a table's rows).   |
| `states`    | Loading, empty, failed, too long, not allowed. For each: what people see, and what they can do.               |
| `motion`    | What moves, and what that tells people. "Nothing" is a good answer.                                           |

Then choose the parts: `pnpm catalog --task "…"`, in your own words. A plan
maps each region of the page to them, as with images.

## The look

One file decides it for every component, story and test:
`src/styles/themes/brand.ts`. It lists only what differs from the base theme.
The names are roles (`action.primary`, `surface.accent`), so change values and
never names. `pnpm test:run src/styles` checks the contrast of every pair the
components use.

1. **Ink and ground first.** `text.*`, `surface.*`, `action.*`,
   `border.control`, `border.focus`, `feedback.*`. Links keep the color of the
   text around them until `text.link` has one. Two or three colors with a job
   each go further than six.
2. **Grounds for parts of a page.** `surface.accent` with `action.onAccent`,
   `surface.onDark` with `text.onDarkPrimary`. `<Section tone="accent">` and
   `tone="inverse"` turn everything inside to that pair: buttons, fields,
   lines, focus.
3. **Type.** `fontFamilies`, `fontSizes`, `lineHeights`, `letterSpacings`,
   `fontWeights`. `accentXLarge` and `accentLarge` are for the few words that
   carry a page; a `clamp()` makes them grow with the screen.
4. **Shape and space.** `borderRadii.button` and `.control`, `layout.*`
   (widths, gutter, the gap between sections).

Another typeface:

1. Put WOFF2 files and the license in `src/assets/fonts/<Name>/`, one file per
   script ("latin" is enough for most visits).
2. Name them in `src/styles/fonts.ts` with the publisher's `unicode-range`,
   and preload the latin one in `index.html`. Delete the font they replace.
3. `pnpm font:fallback src/assets/fonts/<Name>/<file>.woff2 --system Georgia`
   prints the rules for the stand-in people read until the font arrives. Name
   every weight your brand uses (`--weight 400 --weight 800`): each is
   differently wide. Then nothing moves when the fonts swap.
4. The budget for preloaded fonts is in `performance-budgets.json`.

## 2. Compose

- **Bands** from edge to edge are `Section`; their content lines up by
  itself. Equal columns are `Grid`; unequal ones a grid in your own
  `styles.ts`. For what breaks out on purpose, position it against
  `styled(Section)`.
- **One loud thing** per screen. If the headline, a picture and three buttons
  all shout, nothing is said.
- **One main action**, with the same words everywhere it appears. The others
  are links or quiet buttons.
- **Running text** stays under about 75 characters a line
  (`theme.layout.textWidth`).
- **Pictures carry meaning.** Draw an SVG in the view's folder, or use a file
  you have the rights to, with its license beside it. A drawing next to a
  text that says the same is hidden from screen readers; any other needs a
  text alternative.
- **Only true things.** No invented customers, ratings, logos or numbers, and
  no button that leads nowhere. If the page needs proof that nobody has, ask.

It looks like nobody decided when: everything is centered; there are three
equal cards with an icon each; a gradient stands in for an idea; every
section has the same size and weight; the headline would fit any company.

## 3. Look at it

The checks cannot tell whether a page is any good. Open it, or capture it:

```bash
pnpm design capture pricing --label first
```

At least 390, 768 and 1440 px wide, in the longest language or
`"locale": "pseudo"`, each state once, and once by keyboard. A capture fails
when something is wider than the screen; the rest needs eyes. Look for:

- the first screen of a phone: does it say what this is and what to do?
- headlines that wrap badly, touch a picture or lose a letter, in every
  language;
- edges that nearly line up; a gap that is there by accident;
- text on a picture or a colored ground, focus rings, disabled controls;
- anything that jumps while the page loads.

Write down what you saw (`review.rounds`), fix it, capture again, compare. Two
rounds are usually enough. What the tools measured, what you saw and what a
person approved stay three different things.

## An example

The request: "a site for a workshop that weaves new cane seats for old
chairs". Decided: owners standing beside a broken chair, phone in hand, who
expect to throw it away; they should see that it can be saved and write; the
torn seat opens the page, then how to tell which kind it is, what ruins one,
how the price comes about; sturdy and plain-spoken, not a craft fair; one
Clarendon for everything, 160 px against 17; green on pink, straw only for
the cane; nothing moves.

<!-- starter:maintenance-start -->

The result is a product of its own in `scripts/adoption/website/files`, with
its plan in `design/website/plan.json`. `pnpm adopt:check --scenario public`
builds it in a temporary copy, and its captures are then in
`reports/adoption/public/website/report.html`. The counterpart is the invoice
workspace (`--scenario product`): the same components, made for daily work.

<!-- starter:maintenance-end -->
