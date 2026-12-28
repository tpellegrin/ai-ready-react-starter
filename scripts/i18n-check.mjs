#!/usr/bin/env node
// @ts-check
/**
 * i18n consistency check (`pnpm i18n:check`).
 *
 * - Every locale in src/i18n/locales (pseudo included) has exactly the keys
 *   of the source locale (en-US), and every message the same `{placeholder}`
 *   names (rules in scripts/lib/i18n.mjs).
 * - src/i18n/languages.ts and the files in src/i18n/locales name the same
 *   languages.
 * - Every literal key used as `t('some.key')` in src/ exists in en-US.
 * - Texts the generators left in English (src/i18n/pending.json) are
 *   reported as a note, so work can go on; `pnpm i18n:release` fails until
 *   each one is translated or confirmed.
 *
 * Limits: keys built at runtime (`t(\`a.${b}\`)`) cannot be checked here;
 * `t()` only accepts `I18nKey`, so TypeScript rejects unknown keys and
 * computed keys must come from a typed map (e.g. FORM_ERROR_KEYS).
 * `pnpm i18n:pseudo` (and its --check) keeps the pseudo-locale current.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseJson } from './lib/files.mjs';
import {
  findLanguageProblems,
  findLocaleProblems,
  LANGUAGES_FILE,
  offeredLocales,
  pendingTranslations,
  PENDING_FILE,
} from './lib/i18n.mjs';

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);
const srcDir = path.join(projectRoot, 'src');
const localesDir = path.join(srcDir, 'i18n', 'locales');
const SOURCE_LOCALE = 'en-US';

/** @param {string} file */
const readJson = (file) => parseJson(fs.readFileSync(file, 'utf8'));

/**
 * @param {unknown} value
 * @param {string} [prefix]
 * @returns {string[]}
 */
const flattenKeys = (value, prefix = '') => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return prefix ? [prefix] : [];
  }
  return Object.entries(value).flatMap(([key, child]) =>
    flattenKeys(child, prefix ? `${prefix}.${key}` : key),
  );
};

/**
 * @param {string} dir
 * @returns {string[]}
 */
const walkSources = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return walkSources(full);
    return /\.(ts|tsx)$/.test(entry.name) ? [full] : [];
  });

const main = () => {
  const errors = [];
  const localeFiles = fs
    .readdirSync(localesDir)
    .filter((f) => f.endsWith('.json'));
  const load = (/** @type {string} */ file) => ({
    name: path.basename(file, '.json'),
    messages: readJson(path.join(localesDir, file)),
  });
  const source = load(`${SOURCE_LOCALE}.json`);
  const sourceKeys = new Set(flattenKeys(source.messages));
  errors.push(
    ...findLanguageProblems({
      offered: offeredLocales(
        fs.readFileSync(path.join(projectRoot, LANGUAGES_FILE), 'utf8'),
      ),
      files: localeFiles.map((file) => path.basename(file, '.json')),
      source: SOURCE_LOCALE,
    }),
    ...findLocaleProblems(
      source,
      localeFiles.filter((file) => file !== `${SOURCE_LOCALE}.json`).map(load),
    ),
  );

  const keyPattern = /\bt\(\s*['"]([a-zA-Z0-9_.-]+)['"]/g;
  const usedMissing = new Set();
  for (const file of walkSources(srcDir)) {
    const text = fs.readFileSync(file, 'utf8');
    for (const match of text.matchAll(keyPattern)) {
      const key = match[1];
      if (key && !sourceKeys.has(key))
        usedMissing.add(`${key} (${path.relative(projectRoot, file)})`);
    }
  }
  if (usedMissing.size) {
    errors.push(
      `Keys used in code but missing from ${SOURCE_LOCALE}: ${[...usedMissing].join(', ')}`,
    );
  }

  const pendingFile = path.join(projectRoot, PENDING_FILE);
  const pending = pendingTranslations(
    fs.existsSync(pendingFile)
      ? /** @type {import('./lib/i18n.mjs').PendingLedger} */ (
          readJson(pendingFile)
        )
      : {},
    (locale) => {
      const file = path.join(localesDir, `${locale}.json`);
      return fs.existsSync(file) ? readJson(file) : undefined;
    },
  );
  if (pending.length && process.argv.includes('--release')) {
    errors.push(
      ...pending.map(
        ({ locale, key, text }) =>
          `${locale} › ${key}: still the English ${JSON.stringify(text)}. Translate it in src/i18n/locales/${locale}.json or, if the word is the same in that language, delete its entry in ${PENDING_FILE}`,
      ),
    );
  }

  if (errors.length) {
    for (const error of errors) console.error(`[i18n-check] ${error}`);
    process.exit(1);
  }
  if (pending.length) {
    const shown = pending
      .slice(0, 3)
      .map(({ locale, key }) => `${locale} ${key}`)
      .join(', ');
    console.log(
      `[i18n-check] note: ${pending.length} generated ${pending.length === 1 ? 'text is' : 'texts are'} still in English (${shown}${pending.length > 3 ? ', …' : ''}). Translate before shipping: pnpm i18n:release lists them`,
    );
  }
  console.log(
    `[i18n-check] OK (${localeFiles.length} locales, ${sourceKeys.size} keys)`,
  );
};

main();
