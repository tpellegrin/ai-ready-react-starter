#!/usr/bin/env node
// @ts-check
/**
 * Inspects a finished build (after `pnpm build` or `pnpm build:demo`).
 *
 *   node scripts/check-build.mjs [--dir dist] [--profile production|demo] [--base /sub/]
 *
 * - Budgets (performance-budgets.json), as downloaded: what every visit
 *   needs (JS, CSS, preloaded fonts), and the most that one page or other
 *   `import()` adds to it, shared chunks included. All JS together is only
 *   printed: it grows with every page, and nobody downloads all of it.
 * - Fonts are WOFF2.
 * - Code splitting: every page its route table loads with `lazy:` is a
 *   separate chunk that the entry never imports statically.
 * - A public product (starter.manifest.json): its first download holds no
 *   session or data machinery, which its visitors would never use.
 * - Production profile: no demo, mock, MSW, test or story code, no
 *   mockServiceWorker.js and no source maps in the output.
 * - Any profile: nothing from design/ (reference images, plans) or
 *   reports/ (evidence).
 * - Demo profile: the MSW worker is emitted and demo code stays lazy.
 * - Base path: index.html references assets under the expected base.
 *
 * Reads reports/build/<dir>.json, written by scripts/build/module-report.mjs.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';

import { z } from 'zod';

import { readOptions } from './lib/options.mjs';
import { readLazyRoutes } from './lib/routes.mjs';

/** The demo's file is the starter's; a product has the first one only. */
const BUDGETS_FILES = {
  production: 'performance-budgets.json',
  demo: 'performance-budgets.demo.json',
};
const budgetSchema = z.strictObject({
  $comment: z.string().optional(),
  initialJs: z.number().positive(),
  onDemandJs: z.number().positive(),
  css: z.number().positive(),
  preloadedFonts: z.number().positive(),
});

/** Languages load when they are chosen (src/i18n/languages.ts). */
const LOCALES_DIR = 'src/i18n/locales';
/** Part of the first load; never in a build. */
const NOT_LAZY_LOCALES = ['en-US.json', 'pseudo.json'];

/**
 * What must stay out of the initial bundle, beside the languages. Pages are
 * not listed: the route tables (src/views/<group>/index.tsx) say which ones
 * are `lazy:`, and an accidental static import of one fails below. Other
 * lazy modules go here.
 */
const LAZY_MODULES = {
  production: [],
  demo: ['src/mocks/browser.ts'],
};
/** Route tables outside src/views, by the profile that uses them. */
const EXTRA_ROUTE_TABLES = {
  production: [],
  demo: ['src/demo/routes.tsx'],
};

/** Source that must never reach a real (non-demo) build. */
const PRODUCTION_FORBIDDEN_MODULES = [
  { pattern: /^src\/demo\//, reason: 'demo code' },
  { pattern: /^src\/mocks\//, reason: 'mock API code' },
  { pattern: /^src\/features\/[^/]+\/mocks\//, reason: 'feature mock code' },
  {
    pattern: /node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?msw\//,
    reason: 'MSW',
  },
  { pattern: /react-query-devtools/, reason: 'React Query devtools' },
  {
    pattern: /^src\/i18n\/locales\/pseudo\.json$/,
    reason: 'the pseudo-locale of tests and Storybook',
  },
];

/**
 * A website starts without these: they are for accounts and for data from a
 * server (docs/adoption.md#profiles).
 */
const NOT_IN_A_PUBLIC_START =
  /^src\/(?:auth|guards|api|containers\/session)\/|node_modules\/@tanstack\//;

/** Never in any build. */
const ALWAYS_FORBIDDEN_MODULES = [
  { pattern: /^src\/test\//, reason: 'test utilities' },
  { pattern: /\.(test|stories)\.tsx?$/, reason: 'tests or stories' },
  // Reference images can be private; plans and evidence are task artifacts.
  {
    pattern: /^(design|reports)\//,
    reason: 'design references, plans or evidence',
  },
];

const { values } = readOptions('check-build', {
  options: {
    dir: { type: 'string', default: 'dist' },
    profile: { type: 'string', default: 'production' },
    base: { type: 'string' },
  },
});

const root = process.cwd();
const dir = values.dir;
const profile = values.profile;
if (profile !== 'production' && profile !== 'demo') {
  console.error(
    `[check-build] Unknown --profile "${profile}" (production|demo).`,
  );
  process.exit(2);
}

/** @type {string[]} */
const failures = [];
/** @param {string} message */
const fail = (message) => failures.push(message);

const outDir = join(root, dir);
const reportPath = join(root, 'reports/build', `${dir.split('/').pop()}.json`);
if (!existsSync(join(outDir, 'index.html'))) {
  console.error(`[check-build] ${dir}/index.html not found. Build first.`);
  process.exit(2);
}
if (!existsSync(reportPath)) {
  console.error(
    `[check-build] ${relative(root, reportPath)} not found. Rebuild with the project Vite config.`,
  );
  process.exit(2);
}
if (
  statSync(reportPath).mtimeMs + 60_000 <
  statSync(join(outDir, 'index.html')).mtimeMs
) {
  console.error(
    '[check-build] The module report is older than the build. Rebuild.',
  );
  process.exit(2);
}

/**
 * @typedef {{
 *   fileName: string,
 *   isEntry: boolean,
 *   isDynamicEntry: boolean,
 *   facadeModule: string | null,
 *   imports: string[],
 *   dynamicImports: string[],
 *   modules: Record<string, number>,
 * }} ReportChunk
 * @typedef {{ mode: string, base: string, chunks: ReportChunk[], assets: string[] }} BuildReport
 */
/** @param {string} file @returns {unknown} */
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
const report = /** @type {BuildReport} */ (readJson(reportPath));
const chunksByFile = new Map(
  report.chunks.map((chunk) => [chunk.fileName, chunk]),
);

const budgetsName = BUDGETS_FILES[profile];
const budgetsFile = join(root, budgetsName);
const budgets = budgetSchema.safeParse(
  existsSync(budgetsFile) ? readJson(budgetsFile) : undefined,
);
if (!budgets.success) {
  console.error(
    `[check-build] ${budgetsName} is missing or not valid:\n${z.prettifyError(budgets.error)}`,
  );
  process.exit(2);
}
const budget = budgets.data;

/** @param {string} file */
const gzipKb = (file) =>
  gzipSync(readFileSync(join(outDir, file)), { level: 9 }).length / 1024;
/** @param {string} directory @returns {string[]} */
const listFiles = (directory) =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? listFiles(path) : [relative(outDir, path)];
  });
const files = listFiles(outDir);

const html = readFileSync(join(outDir, 'index.html'), 'utf8');

// --- What is loaded together: chunks and everything they import statically ---
/** @param {string} fileName @param {Set<string>} [found] */
const loadedWith = (fileName, found = new Set()) => {
  if (found.has(fileName)) return found;
  found.add(fileName);
  for (const imported of chunksByFile.get(fileName)?.imports ?? [])
    loadedWith(imported, found);
  return found;
};
/** @type {Set<string>} */
const initial = new Set();
for (const chunk of report.chunks)
  if (chunk.isEntry) loadedWith(chunk.fileName, initial);

// --- Budgets ---
const jsFiles = files.filter(
  (file) => file.endsWith('.js') && file !== 'mockServiceWorker.js',
);
const cssFiles = files.filter((file) => file.endsWith('.css'));
/** @param {Iterable<string>} list */
const sum = (list) =>
  [...list].reduce((total, file) => total + gzipKb(file), 0);
const lazyChunks = jsFiles.filter((file) => !initial.has(file));
/** Everything an `import()` loads, by the module it names. */
const onDemand = report.chunks
  .filter(({ fileName }) =>
    report.chunks.some((chunk) => chunk.dynamicImports.includes(fileName)),
  )
  .map(({ fileName, facadeModule }) => ({
    module: facadeModule ?? fileName,
    kb: sum([...loadedWith(fileName)].filter((file) => !initial.has(file))),
  }))
  .sort((a, b) => b.kb - a.kb);
const [heaviest = { module: 'none', kb: 0 }] = onDemand;
// Fonts are compressed files already.
const preloadedFonts = [...html.matchAll(/<link\s[^>]*>/g)]
  .map(([tag]) => tag)
  .filter((tag) => /rel="preload"/.test(tag) && /as="font"/.test(tag))
  .map((tag) => /href="([^"]+)"/.exec(tag)?.[1]?.split('/').pop() ?? '')
  .map((name) => files.find((file) => file.split(/[\\/]/).pop() === name))
  .filter((file) => file !== undefined);

/** @type {Array<[string, number, number]>} */
const budgetRows = [
  ['JS of every visit', sum(initial), budget.initialJs],
  [`JS one page adds (${heaviest.module})`, heaviest.kb, budget.onDemandJs],
  ['CSS', sum(cssFiles), budget.css],
  [
    'preloaded fonts',
    preloadedFonts.reduce(
      (total, file) => total + statSync(join(outDir, file)).size / 1024,
      0,
    ),
    budget.preloadedFonts,
  ],
];
for (const [label, actual, limit] of budgetRows) {
  if (actual > limit) {
    fail(
      `Budget exceeded: ${label}: ${actual.toFixed(1)} kB, allowed ${limit} kB (${budgetsName}).`,
    );
  }
}

for (const file of files.filter((name) =>
  /\.(?:ttf|otf|woff|eot)$/.test(name),
)) {
  fail(
    `${file} is a font in a format several times larger than needed: convert it to WOFF2 (src/styles/fonts.ts).`,
  );
}

// --- Code splitting ---
const viewsDir = join(root, 'src/views');
const routeTables = [
  ...(existsSync(viewsDir) ? readdirSync(viewsDir).sort() : []).map(
    (group) => `src/views/${group}/index.tsx`,
  ),
  ...EXTRA_ROUTE_TABLES[profile],
].filter((file) => existsSync(join(root, file)));
const localesDir = join(root, LOCALES_DIR);
/** @type {string[]} */
const lazyModules = [
  ...(existsSync(localesDir) ? readdirSync(localesDir).sort() : [])
    .filter((file) => !NOT_LAZY_LOCALES.includes(file))
    .map((file) => `${LOCALES_DIR}/${file}`),
  ...LAZY_MODULES[profile],
];
for (const table of routeTables) {
  for (const page of readLazyRoutes(
    readFileSync(join(root, table), 'utf8'),
    table,
  )) {
    const module = ['/index.tsx', '.tsx', '/index.ts', '.ts']
      .map((suffix) => `${page}${suffix}`)
      .find((file) => existsSync(join(root, file)));
    if (module) lazyModules.push(module);
    else fail(`${table} loads ${page} lazily, but there is no such module.`);
  }
}
for (const module of new Set(lazyModules)) {
  const owner = report.chunks.find((chunk) => module in chunk.modules);
  if (!owner) {
    fail(`Expected lazy module ${module} is missing from the build.`);
  } else if (initial.has(owner.fileName)) {
    fail(
      `${module} is in the initial bundle (${owner.fileName}) although it is loaded with import(): something also imports it statically (often a barrel file or a shared constant next to the page). Import it only where it is used, or make its route eager on purpose.`,
    );
  }
}

const manifestFile = join(root, 'starter.manifest.json');
const manifest = /** @type {{ adoption?: { profile?: string } | null }} */ (
  existsSync(manifestFile) ? readJson(manifestFile) : {}
);
if (profile === 'production' && manifest.adoption?.profile === 'public') {
  const early = report.chunks
    .filter(({ fileName }) => initial.has(fileName))
    .flatMap(({ modules }) => Object.keys(modules))
    .filter((module) => NOT_IN_A_PUBLIC_START.test(module));
  if (early.length) {
    // A package is one thing to the reader, however many files it has.
    const names = [
      ...new Set(
        early.map(
          (module) =>
            /node_modules\/(@tanstack\/[^/]+)/.exec(module)?.[1] ?? module,
        ),
      ),
    ].sort();
    fail(
      `Every visitor of this website downloads code for data or accounts: ${names.slice(0, 5).join(', ')}${names.length > 5 ? ` and ${names.length - 5} more` : ''}. Load the page that needs it on demand ("lazy:" in src/views/public/index.tsx), also when it is the start page.`,
    );
  }
}

// --- Forbidden content ---
const forbidden = [
  ...ALWAYS_FORBIDDEN_MODULES,
  ...(profile === 'production' ? PRODUCTION_FORBIDDEN_MODULES : []),
];
/** @type {Map<string, string[]>} */
const violations = new Map();
for (const chunk of report.chunks) {
  for (const module of Object.keys(chunk.modules)) {
    const rule = forbidden.find(({ pattern }) => pattern.test(module));
    if (!rule) continue;
    const found = violations.get(rule.reason) ?? [];
    found.push(`${module} (${chunk.fileName})`);
    violations.set(rule.reason, found);
  }
}
for (const [reason, modules] of violations) {
  const shown = modules.slice(0, 3).join(', ');
  const more = modules.length > 3 ? ` and ${modules.length - 3} more` : '';
  fail(`${reason} in the build: ${shown}${more}`);
}
const hasWorker = files.includes('mockServiceWorker.js');
if (profile === 'production' && hasWorker)
  fail('mockServiceWorker.js must not be in a real build.');
if (profile === 'demo' && !hasWorker)
  fail('Demo builds must emit mockServiceWorker.js.');
const sourceMaps = files.filter((file) => file.endsWith('.map'));
if (profile === 'production' && sourceMaps.length) {
  fail(`Source maps are published with the build: ${sourceMaps.join(', ')}`);
}

// --- Base path ---
const expectedBase = values.base ?? report.base;
if (report.base !== expectedBase) {
  fail(`Built with base "${report.base}", expected "${expectedBase}".`);
}
const assetUrls = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
  .map((match) => match[1] ?? '')
  .filter((url) => url.includes('/assets/'));
for (const url of assetUrls) {
  if (!url.startsWith(`${expectedBase}assets/`)) {
    fail(
      `index.html references ${url} outside the base path "${expectedBase}".`,
    );
  }
}
if (!assetUrls.length) fail('index.html references no built assets.');

// --- Summary ---
console.log(
  `[check-build] ${dir} (profile: ${profile}, mode: ${report.mode}, base: ${report.base})`,
);
for (const [label, actual, limit] of budgetRows) {
  console.log(
    `  ${label.padEnd(56)} ${actual.toFixed(1).padStart(6)} kB  (budget ${limit} kB)`,
  );
}
console.log(
  `  all JS ${sum(jsFiles).toFixed(1)} kB in ${initial.size} initial and ${lazyChunks.length} lazy chunks; ${new Set(lazyModules).size} modules checked to load on demand`,
);

if (failures.length) {
  console.error(`\n[check-build] FAILED (${failures.length}):`);
  for (const message of failures) console.error(`  ✗ ${message}`);
  process.exit(1);
}
console.log('[check-build] OK');
