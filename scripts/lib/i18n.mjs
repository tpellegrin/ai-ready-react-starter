// @ts-check
/**
 * Locale consistency rules used by `pnpm i18n:check` (scripts/i18n-check.mjs)
 * and the pseudo-locale transform (`pnpm i18n:pseudo`, `pnpm adopt`), kept
 * pure so scripts/lib/i18n.test.mjs can prove them with fixture data.
 */

import ts from 'typescript';

/**
 * @param {unknown} value
 * @param {string} [prefix]
 * @returns {Map<string, unknown>} dotted key → leaf value
 */
export const flattenMessages = (value, prefix = '') => {
  /** @type {Map<string, unknown>} */
  const leaves = new Map();
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    if (prefix) leaves.set(prefix, value);
    return leaves;
  }
  for (const [key, child] of Object.entries(value)) {
    for (const [leaf, leafValue] of flattenMessages(
      child,
      prefix ? `${prefix}.${key}` : key,
    )) {
      leaves.set(leaf, leafValue);
    }
  }
  return leaves;
};

/** `{name}` placeholders of a message, sorted. @param {unknown} message */
export const placeholdersOf = (message) =>
  typeof message === 'string'
    ? [...new Set([...message.matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? ''))]
        .filter(Boolean)
        .sort()
    : [];

/**
 * Key parity and placeholder parity of every locale against the source.
 *
 * @param {{ name: string, messages: unknown }} source
 * @param {Array<{ name: string, messages: unknown }>} locales
 * @returns {string[]} one line per problem
 */
export const findLocaleProblems = (source, locales) => {
  const sourceLeaves = flattenMessages(source.messages);
  const problems = [];
  for (const locale of locales) {
    const leaves = flattenMessages(locale.messages);
    const missing = [...sourceLeaves.keys()].filter((k) => !leaves.has(k));
    const extra = [...leaves.keys()].filter((k) => !sourceLeaves.has(k));
    if (missing.length) {
      problems.push(`${locale.name}: missing keys ${missing.join(', ')}`);
    }
    if (extra.length) {
      problems.push(
        `${locale.name}: keys not in ${source.name} ${extra.join(', ')}`,
      );
    }
    for (const [key, message] of sourceLeaves) {
      if (!leaves.has(key)) continue;
      const expected = placeholdersOf(message);
      const actual = placeholdersOf(leaves.get(key));
      if (expected.join() !== actual.join()) {
        const list = (/** @type {string[]} */ names) =>
          names.length ? names.map((n) => `{${n}}`).join(' ') : 'none';
        problems.push(
          `${locale.name} › ${key}: placeholders must match ${source.name} (expected ${list(expected)}, found ${list(actual)}); translate the text around them, never the names`,
        );
      }
    }
  }
  return problems;
};

export const LANGUAGES_FILE = 'src/i18n/languages.ts';

/**
 * The languages a product offers: the keys of `LANGUAGES`.
 * @param {string} source  the text of LANGUAGES_FILE
 * @returns {string[]}
 */
export const offeredLocales = (source) => {
  /** @type {string[]} */
  const found = [];
  /** @param {ts.Node} node */
  const visit = (node) => {
    if (ts.isVariableDeclaration(node) && node.name.getText() === 'LANGUAGES') {
      /** @type {ts.Expression | undefined} */
      let value = node.initializer;
      while (
        value &&
        (ts.isSatisfiesExpression(value) || ts.isAsExpression(value))
      ) {
        value = value.expression;
      }
      if (value && ts.isObjectLiteralExpression(value)) {
        for (const { name } of value.properties) {
          if (name && (ts.isStringLiteral(name) || ts.isIdentifier(name))) {
            found.push(name.text);
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(
    ts.createSourceFile(LANGUAGES_FILE, source, ts.ScriptTarget.Latest, true),
  );
  return found;
};

/**
 * The list of languages against the files with their texts. The source
 * locale may stay unlisted (a product that does not offer English), and
 * `pseudo` always is.
 * @param {{ offered: string[], files: string[], source: string }} project
 * @returns {string[]} one line per problem
 */
export const findLanguageProblems = ({ offered, files, source }) => {
  if (!offered.length) {
    return [`${LANGUAGES_FILE}: no languages found in LANGUAGES`];
  }
  return [
    ...offered
      .filter((locale) => !files.includes(locale))
      .map(
        (locale) =>
          `${LANGUAGES_FILE} offers "${locale}", but src/i18n/locales/${locale}.json does not exist`,
      ),
    ...files
      .filter((locale) => ![...offered, source, 'pseudo'].includes(locale))
      .map(
        (locale) =>
          `src/i18n/locales/${locale}.json belongs to no language in ${LANGUAGES_FILE}: list it there, or delete the file`,
      ),
  ];
};

/**
 * Texts the generators copied from the source locale because only the
 * product knows the translation (usually the name of a thing):
 * locale → key → the copied text. An entry counts as pending while the
 * locale still has exactly that text, so translating it is enough; `pnpm
 * i18n:pseudo` then drops the entry. A word that is right in both languages
 * ("Status") is confirmed by deleting its entry. Everything else may be
 * identical without anyone being asked.
 */
export const PENDING_FILE = 'src/i18n/pending.json';

/** @typedef {Record<string, Record<string, string>>} PendingLedger */

/**
 * @param {PendingLedger} ledger
 * @param {(locale: string) => unknown} messagesOf  undefined if it is gone
 * @returns {Array<{ locale: string, key: string, text: string }>}
 */
export const pendingTranslations = (ledger, messagesOf) =>
  Object.entries(ledger).flatMap(([locale, entries]) => {
    const messages = flattenMessages(messagesOf(locale));
    return Object.entries(entries)
      .filter(([key, text]) => messages.get(key) === text)
      .map(([key, text]) => ({ locale, key, text }));
  });

/**
 * The ledger without what has been translated or removed since.
 * @param {PendingLedger} ledger
 * @param {(locale: string) => unknown} messagesOf
 * @returns {PendingLedger}
 */
export const prunePending = (ledger, messagesOf) => {
  /** @type {PendingLedger} */
  const next = {};
  for (const { locale, key, text } of pendingTranslations(ledger, messagesOf)) {
    next[locale] = { ...next[locale], [key]: text };
  }
  return next;
};

/** @type {Record<string, string>} */
const ACCENTS = {
  A: 'Å',
  B: 'β',
  C: 'Ĉ',
  D: 'Đ',
  E: 'Ę',
  G: 'Ǥ',
  H: 'Ħ',
  I: 'Į',
  J: 'Ĵ',
  K: 'Ķ',
  L: 'Ļ',
  N: 'Ɲ',
  O: 'Ø',
  P: 'Ƥ',
  R: 'Ř',
  S: 'Ŝ',
  T: 'Ŧ',
  U: 'Ũ',
  V: 'Ʋ',
  W: 'Ŵ',
  Y: 'Ɏ',
  Z: 'Ž',
};

/** @param {string} text */
export const pseudoLocalize = (text) => {
  const parts = text.split(/(\{\w+\})/);
  const transformed = parts
    .map((part) =>
      /^\{\w+\}$/.test(part)
        ? part
        : [...part.toUpperCase()].map((ch) => ACCENTS[ch] ?? ch).join(''),
    )
    .join('');
  return `Ꞩ${transformed}Ꞩ`;
};

/**
 * The whole pseudo-locale (`pnpm i18n:pseudo`).
 * @param {unknown} value  the source messages
 * @returns {unknown}
 */
export const pseudoMessages = (value) => {
  if (typeof value === 'string') return pseudoLocalize(value);
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [key, pseudoMessages(child)]),
    );
  }
  return value;
};
