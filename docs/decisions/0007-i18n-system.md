# 0007 — Internationalization (i18n) System

## Status

Accepted

## Decision

All user-facing text must be externalized using the project's i18n system.

## Why

Externalizing text ensures the application is ready for global use and simplifies copy updates. It also prevents developers from hardcoding strings that might not be easily searchable or replaceable.

## Consequences

- No hardcoded strings in JSX.
- Every new feature must include translations for all supported languages.
- Run `pnpm i18n:check` regularly.

## Change guidance

Add keys to JSON files in `src/i18n/locales/` and use the `useI18n` hook to display them.

## Amendment (2026-10)

- `t` is bound to the active language, so memoized components update on
  language change; `I18nProvider` accepts `initialLocale` (stories, tests).
- A generated pseudo-locale (`pnpm i18n:pseudo`) exposes truncation and
  hardcoded strings; `pnpm i18n:check` verifies key parity, literal keys and
  that the pseudo-locale is current.

## Amendment (2026-12): languages load when used

- The base language comes with the app, the others on demand. `main.tsx` loads
  the detected one before it renders. Why: every visitor downloaded every
  language. Tests and Storybook add theirs with `addMessages`.
- A language is remembered only when somebody chose it. Otherwise the browser
  decides, also after its settings change.
- A generated text counts as translated only if it is. Templates bring real
  Portuguese and Spanish for everything they know; what only the product can
  translate is recorded in `src/i18n/pending.json`, and `pnpm i18n:release`
  refuses to ship it. Words that are the same in both languages are confirmed
  by deleting their entry.
- `src/i18n/languages.ts` is the only list of languages. Why: offering just
  English and Portuguese meant eleven edits, and two checks named Spanish.
  Tests of how languages work bring their own list, and what differs between
  languages is shown in stories with the pseudo-locale, so neither depends on
  what a product offers.
- The provider starts in the language `main.tsx` has set and detects nothing
  itself, so tests are in English in every product. All languages the browser
  asks for count, in their order, and then `DEFAULT_LOCALE`.
