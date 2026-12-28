/** @vitest-environment jsdom */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { addMessages, setLocale } from 'i18n';
import { localeOf } from 'test/locales';

import { detectLocale, I18nProvider, useI18n } from './provider';

// Any product's list behaves like this one. The test setup has loaded the
// modules with the real one already.
vi.hoisted(() => vi.resetModules());
vi.mock('./languages', () => {
  const LANGUAGES = {
    'en-US': { name: 'English', currency: 'USD' },
    'pt-BR': { name: 'Português', currency: 'BRL' },
    'de-DE': { name: 'Deutsch', currency: 'EUR' },
  };
  return {
    LANGUAGES,
    OFFERED_LOCALES: Object.keys(LANGUAGES),
    DEFAULT_LOCALE: 'pt-BR',
  };
});

const browserAsksFor = (...languages: string[]) => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue(languages[0] ?? '');
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(languages);
};
afterEach(() => {
  vi.restoreAllMocks();
});

describe('detectLocale', () => {
  it('starts in the language chosen here before', () => {
    browserAsksFor('pt-BR');
    localStorage.setItem('app.lang', 'de-DE');
    expect(detectLocale()).toBe('de-DE');
  });

  it('forgets a choice the product no longer offers', () => {
    browserAsksFor('en-US');
    localStorage.setItem('app.lang', 'fr-FR');
    expect(detectLocale()).toBe('en-US');
  });

  it.each([
    [['de-DE', 'en-US'], 'de-DE'],
    // Another country's variety is closer than another language.
    [['pt-PT', 'en-US'], 'pt-BR'],
    [['en'], 'en-US'],
    // Not only the first one counts.
    [['fr-FR', 'de-CH', 'en-US'], 'de-DE'],
    [['fr-FR'], 'pt-BR'],
  ])('for a browser that asks for %j starts in %s', (languages, locale) => {
    browserAsksFor(...languages);
    expect(detectLocale()).toBe(locale);
  });

  it('works without storage', () => {
    browserAsksFor('de-DE');
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(detectLocale()).toBe('de-DE');
  });
});

const Probe = () => {
  const { lang, setLang, t } = useI18n();
  return (
    <>
      <p>{`${lang}: ${t('common.actions.save')}`}</p>
      <button type="button" onClick={() => setLang(localeOf('de-DE'))}>
        Deutsch
      </button>
    </>
  );
};
const renderProbe = () =>
  render(
    <I18nProvider>
      <Probe />
    </I18nProvider>,
  );

describe('I18nProvider', () => {
  beforeEach(() => {
    setLocale('en-US');
    addMessages(localeOf('de-DE'), {
      common: { actions: { save: 'Sichern' } },
    });
  });

  it('starts in the language main.tsx has set, English in tests', () => {
    renderProbe().unmount();
    expect(document.documentElement.lang).toBe('en-US');

    setLocale(localeOf('de-DE'));
    renderProbe();
    expect(screen.getByText('de-DE: Sichern')).toBeInTheDocument();
    // Nobody has chosen it: next time the browser decides again.
    expect(localStorage.getItem('app.lang')).toBeNull();
  });

  it('switches language, tells the document and remembers the choice', async () => {
    const user = userEvent.setup();
    renderProbe();
    expect(screen.getByText('en-US: Save')).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en-US');

    await user.click(screen.getByRole('button', { name: 'Deutsch' }));

    expect(screen.getByText('de-DE: Sichern')).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('de-DE');
    expect(localStorage.getItem('app.lang')).toBe('de-DE');
  });
});
