// @ts-check
/**
 * What a finished folder shows about how it was made: how much was written
 * and where, how much of it uses what the platform has, and what visitors
 * download. Counts, not judgments; docs/evaluation.md says how to read them.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

import { parseJson } from '../lib/files.mjs';
import { flattenMessages } from '../lib/i18n.mjs';

/** Where a file belongs; the first pattern that fits. @type {Array<[string, RegExp]>} */
const LAYERS = [
  ['tests', /\.(?:test|spec|stories)\.[cm]?[jt]sx?$|^e2e\//],
  ['words', /^src\/i18n\/(?:locales\/|pending)/],
  ['feature', /^src\/features\//],
  ['page', /^src\/views\//],
  ['brand', /^src\/(?:styles|assets)\//],
  ['shared', /^src\//],
  ['configuration', /^\.env|^index\.html$|^public\/|^starter\./],
  ['design', /^design\//],
  ['documentation', /\.md$/],
  ['dependencies', /^(?:package\.json|pnpm-lock\.yaml)$/],
];
/** @param {string} file */
export const layerOf = (file) =>
  LAYERS.find(([, pattern]) => pattern.test(file))?.[0] ?? 'tooling';

/**
 * @typedef {{ file: string, added: number, removed: number, isNew: boolean }} Change
 */

/** @param {string} dir @param {string[]} args */
const git = (dir, args) => {
  const { status, stdout, stderr } = spawnSync(
    'git',
    ['-c', 'core.quotepath=off', ...args],
    { cwd: dir, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  );
  if (status !== 0) throw new Error(`git ${args[0]} failed: ${stderr}`);
  return stdout.split('\n').filter(Boolean);
};

/** The commit a task starts from: the first of its history. @param {string} dir */
export const startOf = (dir) =>
  git(dir, ['rev-list', '--max-parents=0', 'HEAD'])[0] ?? '';

/**
 * Everything that differs from `base`, committed or not.
 * @param {string} dir
 * @param {string} base
 * @returns {Change[]}
 */
export const changesSince = (dir, base) => {
  const added = new Set(
    git(dir, ['diff', '--name-only', '--no-renames', '--diff-filter=A', base]),
  );
  const tracked = git(dir, ['diff', '--numstat', '--no-renames', base]).map(
    (line) => {
      const [plus = '0', minus = '0', file = ''] = line.split('\t');
      return {
        file,
        // "-" for a binary file.
        added: Number(plus) || 0,
        removed: Number(minus) || 0,
        isNew: added.has(file),
      };
    },
  );
  const untracked = git(dir, ['ls-files', '--others', '--exclude-standard'])
    .filter((file) => fs.statSync(path.join(dir, file)).isFile())
    .map((file) => ({
      file,
      added: fs.readFileSync(path.join(dir, file), 'utf8').split('\n').length,
      removed: 0,
      isNew: true,
    }));
  return [...tracked, ...untracked];
};

/** Files and lines per layer, the largest first. @param {Change[]} changes */
export const scopeOf = (changes) => {
  /** @type {Map<string, { layer: string, created: number, edited: number, lines: number }>} */
  const layers = new Map();
  for (const { file, added, isNew } of changes) {
    const layer = layerOf(file);
    const row = layers.get(layer) ?? { layer, created: 0, edited: 0, lines: 0 };
    row[isNew ? 'created' : 'edited'] += 1;
    row.lines += added;
    layers.set(layer, row);
  }
  return [...layers.values()].sort((a, b) => b.lines - a.lines);
};

const SHARED_IMPORT =
  /from '((?:api|auth|components|config|containers|forms|globals|i18n|styles|utils)(?:\/[\w/-]+)?)'/g;

/**
 * How the product code of a change is built: what it takes from the
 * platform, and what it makes itself.
 * @param {Array<{ file: string, text: string }>} sources
 */
export const reuseOf = (sources) => {
  const product = sources.filter(
    ({ file }) =>
      /^src\/.*\.tsx?$/.test(file) &&
      !/\.(?:test|stories)\.tsx?$|\/(?:mocks|test|styles)\//.test(file),
  );
  /** @param {RegExp} pattern */
  const count = (pattern) =>
    product.reduce(
      (sum, { text }) => sum + [...text.matchAll(pattern)].length,
      0,
    );
  const shared = new Set(
    product.flatMap(({ text }) =>
      [...text.matchAll(SHARED_IMPORT)].map(([, from = '']) => from),
    ),
  );
  return {
    sharedModules: [...shared].sort(),
    /** Styled elements of its own. */
    ownElements: count(/\bstyled(?:\.\w+|\()/g),
    /** Controls and tables written from scratch. */
    rawControls: count(/<(?:button|input|select|textarea|table|dialog)\b/g),
    /** Requests past the API client. */
    ownRequests: count(/\b(?:fetch|XMLHttpRequest|axios)\s*[(.]/g),
  };
};

/** Texts nobody has translated: still English in another language. @param {string} dir @param {string} base */
export const untranslatedSince = (dir, base) => {
  const folder = 'src/i18n/locales';
  /** @param {string} text */
  const messages = (text) =>
    flattenMessages(
      /** @type {Parameters<typeof flattenMessages>[0]} */ (parseJson(text)),
    );
  /** @param {string} name */
  const now = (name) =>
    messages(fs.readFileSync(path.join(dir, folder, name), 'utf8'));
  const english = now('en-US.json');
  const before = messages(
    git(dir, ['show', `${base}:${folder}/en-US.json`]).join('\n'),
  );
  const others = fs
    .readdirSync(path.join(dir, folder))
    .filter((name) => !['en-US.json', 'pseudo.json'].includes(name));
  return others.flatMap((name) => {
    const translated = now(name);
    return [...english]
      .filter(
        ([key, text]) =>
          before.get(key) !== text && translated.get(key) === text,
      )
      .map(([key]) => `${name.replace('.json', '')}: ${key}`);
  });
};

/** What a visitor downloads, in compressed kB. @param {string} dist */
export const bundleOf = (dist) => {
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  /** @param {string} file */
  const size = (file) =>
    gzipSync(fs.readFileSync(path.join(dist, file)), { level: 9 }).length /
    1024;
  /** @param {string[]} files */
  const total = (files) =>
    Math.round(files.reduce((sum, file) => sum + size(file), 0) * 10) / 10;
  const assets = fs
    .readdirSync(dist, { recursive: true, encoding: 'utf8' })
    .map((file) => file.split(path.sep).join('/'));
  const scripts = assets.filter((file) => /\.m?js$/.test(file));
  return {
    firstVisitJs: total(scripts.filter((file) => html.includes(file))),
    allJs: total(scripts),
  };
};

/** Packages a change adds. @param {string} dir @param {string} base */
export const packagesSince = (dir, base) => {
  /** @param {string} text */
  const names = (text) => {
    const { dependencies = {}, devDependencies = {} } =
      /** @type {{ dependencies?: Record<string, string>, devDependencies?: Record<string, string> }} */ (
        parseJson(text)
      );
    return Object.keys({ ...dependencies, ...devDependencies });
  };
  const before = names(git(dir, ['show', `${base}:package.json`]).join('\n'));
  return names(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).filter(
    (name) => !before.includes(name),
  );
};
