# Internationalization

All text people read comes from `locales/<language>.json`, through `t()` from
`useI18n()` (`i18n/provider`). Keys are typed: an unknown one does not
compile. Numbers, amounts, dates and file sizes go through the formatters in
`i18n` with the active `lang`.

## Add or change a text

1. Write it in every language, in full sentences with `{placeholders}`:
   `"total": "{count} invoices"`. Do not glue sentences together from parts;
   word order differs.
2. `pnpm i18n:pseudo` regenerates the pseudo-language (`pseudo.json`): longer,
   accented text that shows at a glance what is not translated or does not fit.
3. `pnpm i18n:check` compares keys and placeholders.

There are no plural forms: phrase around them ("Invoices: {count}").

## What is still to translate

Generators ship real translations and cannot know your product's words. Those
stay English in the other languages and are listed in `pending.json`.
Development goes on; `pnpm i18n:release` (run it before you ship) fails until
each is translated. Is the text rightly the same in both ("Status")? Confirm
it by removing its key from `pending.json`.

## Languages

[`languages.ts`](languages.ts) is the only list: the language somebody starts
in, the selector, types, tests, Storybook and the checks follow it.

- **Add one:** its texts in `locales/<language>.json`, complete, and its entry
  in `languages.ts` (its name in the language itself, its usual currency).
- **Remove one:** delete both. With one language left, the selector is gone
  too. `pnpm i18n:check` notices a removal that is only half done.
- **Not in English?** Keep `en-US.json`: it is where the texts come from, and
  what is shown while another is missing. Without an entry in `languages.ts`
  nobody can choose it.
- `DEFAULT_LOCALE` is for people whose browser asks for none of them. What
  somebody has chosen always comes first, then the languages of their
  browser.

English is part of the first load; every other language is loaded when
somebody uses it. Tests are in English and stories in the language of the
toolbar, whatever the product offers: both have all texts at once
(`src/test/locales.ts`).
