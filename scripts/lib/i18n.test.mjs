import { describe, expect, it } from 'vitest';

import {
  findLanguageProblems,
  findLocaleProblems,
  offeredLocales,
  pendingTranslations,
  placeholdersOf,
  prunePending,
} from './i18n.mjs';

const source = {
  name: 'en-US',
  messages: {
    greeting: 'Hello, {name}!',
    items: { count: '{count} items in {list}', empty: 'Nothing here' },
  },
};

describe('findLocaleProblems', () => {
  it('accepts a complete translation with the same placeholders in any order', () => {
    const pt = {
      name: 'pt-BR',
      messages: {
        greeting: 'Olá, {name}!',
        items: { count: 'Em {list}: {count} itens', empty: 'Nada aqui' },
      },
    };
    expect(findLocaleProblems(source, [pt])).toEqual([]);
  });

  it('reports missing and extra keys', () => {
    const es = {
      name: 'es-ES',
      messages: { greeting: 'Hola, {name}', items: { total: '{count}' } },
    };
    expect(findLocaleProblems(source, [es])).toEqual([
      'es-ES: missing keys items.count, items.empty',
      'es-ES: keys not in en-US items.total',
    ]);
  });

  it('reports translated, missing or extra placeholders', () => {
    const pt = {
      name: 'pt-BR',
      messages: {
        greeting: 'Olá, {nome}!',
        items: { count: '{count} itens', empty: 'Nada aqui {count}' },
      },
    };
    const problems = findLocaleProblems(source, [pt]);
    expect(problems).toHaveLength(3);
    expect(problems[0]).toBe(
      'pt-BR › greeting: placeholders must match en-US (expected {name}, found {nome}); translate the text around them, never the names',
    );
    expect(problems[1]).toContain('expected {count} {list}, found {count}');
    expect(problems[2]).toContain('expected none, found {count}');
  });
});

describe('the languages a product offers', () => {
  const list = (/** @type {string} */ entries) =>
    `type Language = {};\nexport const LANGUAGES = {${entries}} satisfies Record<string, Language>;`;
  const offered = offeredLocales(
    list("'en-US': { name: 'English' }, 'pt-BR': { name: 'x', load: () => a }"),
  );

  it('are the keys of LANGUAGES', () => {
    expect(offered).toEqual(['en-US', 'pt-BR']);
    expect(offeredLocales(list(''))).toEqual([]);
  });

  it('have the same files, and English may be the source only', () => {
    const files = ['en-US', 'pt-BR', 'pseudo'];
    const source = 'en-US';
    expect(findLanguageProblems({ offered, files, source })).toEqual([]);
    expect(findLanguageProblems({ offered: ['pt-BR'], files, source })).toEqual(
      [],
    );
  });

  it('are reported when a removal or an addition is only half done', () => {
    const files = ['en-US', 'es-ES', 'pseudo'];
    expect(findLanguageProblems({ offered, files, source: 'en-US' })).toEqual([
      'src/i18n/languages.ts offers "pt-BR", but src/i18n/locales/pt-BR.json does not exist',
      'src/i18n/locales/es-ES.json belongs to no language in src/i18n/languages.ts: list it there, or delete the file',
    ]);
    expect(
      findLanguageProblems({ offered: [], files, source: 'en-US' }),
    ).toEqual(['src/i18n/languages.ts: no languages found in LANGUAGES']);
  });
});

describe('placeholdersOf', () => {
  it('lists each placeholder once, sorted', () => {
    expect(placeholdersOf('{b} {a} {b}')).toEqual(['a', 'b']);
    expect(placeholdersOf(42)).toEqual([]);
  });
});

describe('pending translations', () => {
  const ledger = {
    'pt-BR': { 'items.title': 'Items', 'items.status': 'Status', gone: 'x' },
    'fr-FR': { 'items.title': 'Items' },
  };
  /** @param {string} locale */
  const messagesOf = (locale) =>
    locale === 'pt-BR'
      ? { items: { title: 'Itens', status: 'Status', other: 'Items' } }
      : undefined;

  it('are the recorded copies nobody has touched, never other equal words', () => {
    expect(pendingTranslations(ledger, messagesOf)).toEqual([
      { locale: 'pt-BR', key: 'items.status', text: 'Status' },
    ]);
  });

  it('leave the ledger once translated, removed or without a locale', () => {
    expect(prunePending(ledger, messagesOf)).toEqual({
      'pt-BR': { 'items.status': 'Status' },
    });
  });
});
