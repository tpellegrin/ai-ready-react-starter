import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { expect, it } from 'vitest';

import { sha256 } from '../../lib/overlay.mjs';

/**
 * The website replaces files that the starter or the public profile ships as
 * they are. When one of these changes, the website's version has to be
 * compared with the new one. `pnpm adopt:check --scenario public` finds that
 * too, and the same for generated files, but only after many minutes.
 */
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');

/**
 * A file as a website has it right after adoption, or null: written by a
 * generator, or changed by adoption (it has markers).
 * @param {string} file
 */
const shipped = (file) => {
  const found = [
    'scripts/profiles/public/files',
    'scripts/profiles/shared/files',
    '.',
  ]
    .map((folder) => path.join(root, folder, file))
    .find((candidate) => fs.existsSync(candidate));
  const content = found ? fs.readFileSync(found) : null;
  return content?.includes('starter:') ? null : content;
};

it('was compared with the files it replaces as they are now', () => {
  const { replace, remove } =
    /** @type {import('../../lib/overlay.mjs').Overlay} */ (
      JSON.parse(fs.readFileSync(path.join(here, 'overlay.json'), 'utf8'))
    );
  const known = Object.entries({ ...replace, ...remove }).flatMap(
    ([file, recorded]) => {
      const content = shipped(file);
      return content ? [{ file, recorded, now: sha256(content) }] : [];
    },
  );
  expect(known.length).toBeGreaterThan(10);
  // Compare each with its version in files/, then record the hash.
  expect(
    known
      .filter(({ recorded, now }) => recorded !== now)
      .map(({ file, now }) => `${file} is now ${now}`),
  ).toEqual([]);
});
