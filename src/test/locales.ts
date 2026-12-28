import { addMessages, type Locale } from 'i18n';

/**
 * A language for tests of what differs between languages (separators, dates,
 * detection). It need not be one the product offers, so those tests stay
 * when the product's languages change.
 */
export const localeOf = (tag: string) => tag as Locale;

/** The app loads languages on demand; tests and stories have them at once. */
export const addEveryLocale = () => {
  const files = import.meta.glob('../i18n/locales/*.json', {
    eager: true,
    import: 'default',
  });
  for (const [file, texts] of Object.entries(files)) {
    addMessages(localeOf(file.replace(/^.*\/|\.json$/g, '')), texts);
  }
};
