#!/usr/bin/env node
// @ts-check
/**
 * Regenerates src/i18n/locales/pseudo.json from en-US.json.
 *
 *   pnpm i18n:pseudo           write pseudo.json
 *   node scripts/i18n-pseudo.mjs --check   fail if pseudo.json is stale
 *
 * The pseudo locale makes untranslated (hardcoded) copy and truncation easy
 * to spot: text is accented, upper-cased and wrapped in "Ꞩ" markers, while
 * {placeholders} are preserved.
 *
 * Writing also drops translated entries from src/i18n/pending.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseJson } from './lib/files.mjs';
import { PENDING_FILE, prunePending, pseudoMessages } from './lib/i18n.mjs';

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);
const localesDir = path.join(projectRoot, 'src', 'i18n', 'locales');
const sourceFile = path.join(localesDir, 'en-US.json');
const targetFile = path.join(localesDir, 'pseudo.json');

const expected = `${JSON.stringify(
  pseudoMessages(JSON.parse(fs.readFileSync(sourceFile, 'utf8'))),
  null,
  2,
)}\n`;

if (process.argv.includes('--check')) {
  const current = fs.existsSync(targetFile)
    ? fs.readFileSync(targetFile, 'utf8')
    : '';
  if (current !== expected) {
    console.error(
      '[i18n-pseudo] pseudo.json is out of date. Run `pnpm i18n:pseudo`.',
    );
    process.exit(1);
  }
  console.log('[i18n-pseudo] OK');
} else {
  fs.writeFileSync(targetFile, expected);
  console.log(`[i18n-pseudo] Wrote ${path.relative(projectRoot, targetFile)}`);

  const pendingFile = path.join(projectRoot, PENDING_FILE);
  if (fs.existsSync(pendingFile)) {
    const ledger = /** @type {import('./lib/i18n.mjs').PendingLedger} */ (
      parseJson(fs.readFileSync(pendingFile, 'utf8'))
    );
    const next = prunePending(ledger, (locale) => {
      const file = path.join(localesDir, `${locale}.json`);
      return fs.existsSync(file)
        ? parseJson(fs.readFileSync(file, 'utf8'))
        : undefined;
    });
    if (!Object.keys(next).length) fs.rmSync(pendingFile);
    else fs.writeFileSync(pendingFile, `${JSON.stringify(next, null, 2)}\n`);
  }
}
