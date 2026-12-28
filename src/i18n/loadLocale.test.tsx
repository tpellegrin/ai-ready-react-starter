/** @vitest-environment jsdom */
import { act, render, screen, waitFor } from '@testing-library/react';

import { localeOf } from 'test/locales';

const GERMAN = localeOf('de-DE');
const FRENCH = localeOf('fr-FR');

/**
 * The test setup preloads every locale; a fresh module has only English.
 * Any product's list behaves like this one, whose texts arrive when the
 * test says so.
 */
const freshI18n = async () => {
  const arrive = new Map<string, () => void>();
  const language = (tag: string, close: string) => ({
    name: tag,
    currency: 'EUR',
    load: () =>
      new Promise((resolve) => {
        arrive.set(tag, () =>
          resolve({ default: { common: { actions: { close } } } }),
        );
      }),
  });
  vi.resetModules();
  vi.doMock('./languages', () => ({
    LANGUAGES: {
      'en-US': { name: 'English', currency: 'USD' },
      'de-DE': language('de-DE', 'Schließen'),
      'fr-FR': language('fr-FR', 'Fermer'),
    },
    OFFERED_LOCALES: ['en-US', 'de-DE', 'fr-FR'],
    DEFAULT_LOCALE: 'en-US',
  }));
  const i18n = await import('./index');
  const { I18nProvider, useI18n } = await import('./provider');
  return {
    i18n,
    I18nProvider,
    useI18n,
    arrive: (tag: string) => arrive.get(tag)?.(),
  };
};

afterEach(() => {
  vi.doUnmock('./languages');
  vi.resetModules();
});

describe('loading a locale', () => {
  it('starts with English and loads others when asked', async () => {
    const { i18n, arrive } = await freshI18n();
    expect(i18n.isLocaleLoaded(GERMAN)).toBe(false);
    expect(i18n.translate(GERMAN, 'common.actions.close')).toBe('Close');
    const loading = i18n.loadLocale(GERMAN);
    arrive('de-DE');
    await loading;
    expect(i18n.translate(GERMAN, 'common.actions.close')).toBe('Schließen');
    // Where it has no text of its own.
    expect(i18n.translate(GERMAN, 'common.actions.cancel')).toBe('Cancel');
  });

  it('has no texts for the test-only pseudo locale', async () => {
    const { i18n } = await freshI18n();
    await expect(i18n.loadLocale('pseudo')).rejects.toThrow('pseudo');
  });

  it('switches when the texts are there, to the latest choice', async () => {
    const { I18nProvider, useI18n, arrive } = await freshI18n();
    let choose: ReturnType<typeof useI18n>['setLang'] = () => undefined;
    const Probe = () => {
      const { lang, setLang, t } = useI18n();
      choose = setLang;
      return <p>{`${lang}: ${t('common.actions.close')}`}</p>;
    };
    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );
    act(() => {
      choose(FRENCH);
      choose(GERMAN);
    });
    // Nothing half-translated in between.
    expect(screen.getByText('en-US: Close')).toBeInTheDocument();
    arrive('de-DE');
    expect(await screen.findByText('de-DE: Schließen')).toBeInTheDocument();
    // Set after the page has changed.
    await waitFor(() => expect(document.documentElement.lang).toBe('de-DE'));

    // The earlier choice arrives late, and no longer counts.
    await act(async () => {
      arrive('fr-FR');
      await Promise.resolve();
    });
    expect(screen.getByText('de-DE: Schließen')).toBeInTheDocument();
    expect(localStorage.getItem('app.lang')).toBe('de-DE');
  });

  it('says English, not the wanted language, while its texts are missing', async () => {
    localStorage.setItem('app.lang', 'de-DE');
    const { i18n, I18nProvider, useI18n } = await freshI18n();
    // main.tsx sets it only when the texts have loaded.
    i18n.setLocale(GERMAN);
    const Probe = () => <p>{useI18n().t('common.actions.close')}</p>;
    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );
    expect(screen.getByText('Close')).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en-US');
    // The choice is kept for the next visit.
    expect(localStorage.getItem('app.lang')).toBe('de-DE');
  });
});
