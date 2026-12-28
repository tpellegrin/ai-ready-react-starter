import { IS_DEV } from 'config';

import { LANGUAGES, type Language } from './languages';
import enUS from './locales/en-US.json';

export type DotNestedKeys<T> = T extends
  | string
  | number
  | boolean
  | null
  | undefined
  ? never
  : {
      [K in Extract<keyof T, string>]: T[K] extends Record<string, unknown>
        ? `${K}` | `${K}.${DotNestedKeys<T[K]>}`
        : `${K}`;
    }[Extract<keyof T, string>];

export type Messages = typeof enUS;
export type I18nKey = DotNestedKeys<Messages>;

/**
 * What the app has whatever it offers: English, the source of every text,
 * and `pseudo` (long, accented English) for tests and Storybook.
 */
type BuiltIn = 'en-US' | 'pseudo';
export type Locale = keyof typeof LANGUAGES | BuiltIn;

const languages: Partial<Record<Locale, Language>> = LANGUAGES;

/** Shown where another language has no text. */
const baseLocale = 'en-US';
const messages: Partial<Record<Locale, unknown>> = { [baseLocale]: enUS };

export const isLocaleLoaded = (locale: Locale): boolean =>
  messages[locale] !== undefined;

/** Adds a locale's texts directly (test setup, Storybook). */
export const addMessages = (locale: Locale, texts: unknown): void => {
  messages[locale] = texts;
};

/** Resolves once the locale's texts are there; rejects if they cannot load. */
export const loadLocale = async (locale: Locale): Promise<void> => {
  if (isLocaleLoaded(locale)) return;
  const load = languages[locale]?.load;
  if (!load) throw new Error(`No texts for the locale "${locale}"`);
  addMessages(locale, (await load()).default);
};

let currentLocale: Locale = baseLocale;

export const getLocale = (): Locale => currentLocale;
export const setLocale = (locale: Locale) => {
  currentLocale = locale;
};

const getByPath = (obj: unknown, path: string): unknown => {
  return path.split('.').reduce<unknown>((acc, part) => {
    if (
      acc &&
      typeof acc === 'object' &&
      part in (acc as Record<string, unknown>)
    ) {
      return (acc as Record<string, unknown>)[part];
    }
    return undefined;
  }, obj);
};

const interpolate = (
  template: string,
  params?: Record<string, string | number>,
) => {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, k: string) =>
    params[k] !== undefined ? String(params[k]) : `{${k}}`,
  );
};

export type TranslationParams = Record<string, string | number>;

/** Pure lookup for an explicit locale (falls back to the base locale). */
export const translate = (
  locale: Locale,
  key: I18nKey,
  params?: TranslationParams,
): string => {
  const candidate = getByPath(messages[locale], key);
  if (typeof candidate === 'string') return interpolate(candidate, params);
  const fallback = getByPath(messages[baseLocale], key);
  if (typeof fallback === 'string') return interpolate(fallback, params);
  if (IS_DEV) {
    // Surface missing keys during development.
    console.warn(`[i18n] Missing key: ${key}`);
  }
  return key; // last-resort echo of the key
};

/**
 * Translate with the active locale, for code outside React (e.g. startup
 * errors). Components must use `useI18n().t`, which re-renders and changes
 * identity when the locale changes.
 */
export const t = (key: I18nKey, params?: TranslationParams): string =>
  translate(currentLocale, key, params);

// Formatters (locale-aware)
/** The currency a locale formats amounts in when none is given. */
export const defaultCurrency = (locale: Locale): string =>
  languages[locale]?.currency ?? 'USD';

export const formatCurrency = (
  value: number,
  opts?: {
    locale?: Locale | undefined;
    currency?: string | undefined;
    maximumFractionDigits?: number | undefined;
  },
): string => {
  const locale = opts?.locale ?? getLocale();
  const currency = opts?.currency ?? defaultCurrency(locale);
  const maximumFractionDigits = opts?.maximumFractionDigits ?? 2;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits,
  }).format(value);
};

export const formatNumber = (
  value: number,
  opts?: {
    locale?: Locale | undefined;
    maximumFractionDigits?: number | undefined;
    useGrouping?: boolean | undefined;
  },
): string => {
  const locale = opts?.locale ?? getLocale();
  const maximumFractionDigits = opts?.maximumFractionDigits ?? 0;
  const useGrouping = opts?.useGrouping ?? true;
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits,
    useGrouping,
  }).format(value);
};

export const formatPercent = (
  value: number,
  options?: { maximumFractionDigits?: number },
): string =>
  new Intl.NumberFormat(getLocale(), {
    style: 'percent',
    maximumFractionDigits: options?.maximumFractionDigits ?? 0,
  }).format(value);

/**
 * A date from an API, in the user's language. A plain date ("2026-05-01")
 * has no time zone and is shown as written; `new Date()` alone would read it
 * as midnight UTC, which is the evening before in the Americas.
 */
export const formatDate = (
  value: string,
  opts?: {
    locale?: Locale | undefined;
    dateStyle?: 'short' | 'medium' | 'long' | undefined;
    /** Also show the time (ignored for plain dates). */
    timeStyle?: 'short' | undefined;
  },
): string => {
  const isPlainDate = /^\d{4}-\d{2}-\d{2}$/.test(value);
  return new Intl.DateTimeFormat(opts?.locale ?? getLocale(), {
    dateStyle: opts?.dateStyle ?? 'medium',
    ...(isPlainDate ? { timeZone: 'UTC' } : {}),
    ...(opts?.timeStyle && !isPlainDate ? { timeStyle: opts.timeStyle } : {}),
  }).format(new Date(value));
};

const FILE_SIZE_UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte'] as const;

/** 2400 → "2.4 kB" (decimal units, like file managers show them). */
export const formatFileSize = (
  bytes: number,
  opts?: { locale?: Locale | undefined },
): string => {
  const step = Math.min(
    Math.floor(Math.log10(Math.max(bytes, 1)) / 3),
    FILE_SIZE_UNITS.length - 1,
  );
  return new Intl.NumberFormat(opts?.locale ?? getLocale(), {
    style: 'unit',
    unit: FILE_SIZE_UNITS[step] ?? 'byte',
    unitDisplay: step ? 'short' : 'long',
    maximumFractionDigits: 1,
  }).format(bytes / 1000 ** step);
};

export const formatDuration = (months: number): string => {
  const years = Math.floor(months / 12);
  const remMonths = months % 12;
  const parts: string[] = [];
  const locale = getLocale();
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const clean = (s: string) => s.replace(/^\s*in\s+|\s+ago\s*$/gi, '').trim();
  if (years > 0) parts.push(clean(rtf.format(years, 'year')));
  if (remMonths > 0) parts.push(clean(rtf.format(remMonths, 'month')));
  return parts.join(' ');
};

export default {
  t,
  setLocale,
  getLocale,
  formatCurrency,
  formatDate,
  formatFileSize,
  formatNumber,
  formatPercent,
  formatDuration,
};
