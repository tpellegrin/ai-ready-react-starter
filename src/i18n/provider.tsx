import React from 'react';
import { runDetached } from 'utils/async';
import {
  getLocale,
  isLocaleLoaded,
  loadLocale,
  setLocale as setI18nLocale,
  translate,
  type I18nKey,
  type Locale,
  type TranslationParams,
} from 'i18n';

import { DEFAULT_LOCALE, OFFERED_LOCALES } from './languages';

// Single source of truth key for persistence
const LANG_KEY = 'app.lang';

export type I18nContext = {
  lang: Locale;
  setLang: (l: Locale) => void;
  /** Bound to `lang`: a new function per locale, so memoized copy updates. */
  t: (key: I18nKey, params?: TranslationParams) => string;
};

const Ctx = React.createContext<I18nContext | null>(null);

/** `pt` of `pt-PT`. */
const languageOf = (tag: string) => tag.toLowerCase().split('-')[0];

/**
 * The language to start in: what somebody chose here, else the first one
 * their browser asks for that the product offers, else its own. main.tsx
 * calls this once and loads the texts before the first render.
 */
export function detectLocale(): Locale {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    const chosen = OFFERED_LOCALES.find((locale) => locale === saved);
    if (chosen) return chosen;
  } catch {
    // Storage can be unavailable (privacy modes, blocked cookies): fall through.
  }
  for (const tag of [navigator.language, ...navigator.languages]) {
    // Somebody from Portugal gets Brazilian Portuguese rather than English.
    const match =
      OFFERED_LOCALES.find((locale) => locale === tag) ??
      OFFERED_LOCALES.find((locale) => languageOf(locale) === languageOf(tag));
    if (match) return match;
  }
  return DEFAULT_LOCALE;
}

/** Only what the user chose: otherwise the browser's language decides. */
const remember = (lang: Locale) => {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // Storage unavailable: the choice still applies for this session.
  }
  try {
    document.cookie = `lang=${lang}; Path=/; SameSite=Lax; Max-Age=${60 * 60 * 24 * 365}`;
  } catch {
    // Cookies can be blocked; the cookie is only a hint for a server.
  }
};

/**
 * The language of everything below it, and a way to change it. It starts in
 * the one main.tsx set (`setLocale`), so tests are in English whatever the
 * product offers and whatever browser they run in.
 *
 * All text people read goes through `t`; it lives in locales/*.json.
 */
export const I18nProvider: React.FC<
  React.PropsWithChildren<{
    /** Start in this locale (stories, tests) instead of the current one. */
    initialLocale?: Locale | undefined;
  }>
> = ({ children, initialLocale }) => {
  const [lang, setLangState] = React.useState<Locale>(() => {
    const wanted = initialLocale ?? getLocale();
    // Texts that could not load at startup: English, and marked as English.
    const initial = isLocaleLoaded(wanted) ? wanted : 'en-US';
    setI18nLocale(initial);
    return initial;
  });

  const requested = React.useRef<Locale | null>(null);
  const setLang = React.useCallback((nextLang: Locale) => {
    requested.current = nextLang;
    const apply = () => {
      // Loading takes a moment: only the latest choice counts.
      if (requested.current !== nextLang) return;
      setI18nLocale(nextLang);
      setLangState(nextLang);
      remember(nextLang);
    };
    if (isLocaleLoaded(nextLang)) apply();
    // Without its texts the interface stays in the language it has.
    else runDetached(loadLocale(nextLang).then(apply));
  }, []);

  React.useEffect(() => {
    // Update document language metadata
    document.documentElement.lang = lang;
    document.documentElement.setAttribute('data-lang', lang);
  }, [lang]);

  const t = React.useCallback(
    (key: I18nKey, params?: TranslationParams) => translate(lang, key, params),
    [lang],
  );

  const value = React.useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};

export const useI18n = () => {
  const ctx = React.useContext(Ctx);
  if (!ctx) throw new Error('useI18n must be used within I18nProvider');
  return ctx;
};
