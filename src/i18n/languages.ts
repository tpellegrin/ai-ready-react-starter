/**
 * The languages people can choose, in the order the selector shows them.
 * This is the only list: types, the language somebody starts in, the
 * selector, tests, Storybook and `pnpm i18n:check` follow it. Adding and
 * removing one: README.md.
 */
export type Language = {
  /** Its name, in the language itself. */
  name: string;
  /** What amounts are in when nothing else is said. */
  currency: string;
  /** Its texts, loaded when somebody uses it. English comes with the app. */
  load?: () => Promise<{ default: unknown }>;
};

export const LANGUAGES = {
  'en-US': { name: 'English', currency: 'USD' },
  'pt-BR': {
    name: 'Português',
    currency: 'BRL',
    load: () => import('./locales/pt-BR.json'),
  },
  'es-ES': {
    name: 'Español',
    currency: 'EUR',
    load: () => import('./locales/es-ES.json'),
  },
} satisfies Record<string, Language>;

export const OFFERED_LOCALES = Object.keys(
  LANGUAGES,
) as (keyof typeof LANGUAGES)[];

/** For people whose browser asks for none of them. */
export const DEFAULT_LOCALE: keyof typeof LANGUAGES = 'en-US';
