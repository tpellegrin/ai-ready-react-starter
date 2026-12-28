// @ts-check
/**
 * Shared by the adoption scenarios (scripts/check-adoption.mjs): adopts a
 * temporary copy the way a team does, checks the result, and runs that
 * product's own `pnpm verify`. What must be true is written here, not read
 * from the code under test, so a check that disappears is noticed.
 */
import fs from 'node:fs';
import path from 'node:path';

import { parseJson } from '../lib/files.mjs';
import { planOverlay } from '../lib/overlay.mjs';

/**
 * @typedef {ReturnType<typeof import('../lib/workspace.mjs').createWorkspace>} Workspace
 * @typedef {ReturnType<typeof import('../lib/workspace.mjs').createReport>} Report
 * @typedef {{ name: string, projectRoot: string, workspace: Workspace, report: Report }} Context
 */

/** What `pnpm verify` runs in a product, in order. */
export const PRODUCT_STEPS = [
  'format',
  'lint',
  'stylelint',
  'typecheck',
  'i18n',
  'docs',
  'architecture',
  'design',
  'tooling',
  'unit',
  'audit',
  'coverage',
  'build',
  'check-build',
  'storybook',
  'storybook-build',
  'e2e',
  'design-regression',
  'generator',
];
/** More steps while the starter's demo is still there. */
export const DEMO_STEPS = ['build-demo', 'check-build-demo'];
/** Steps whose report counts tests: zero would mean nothing was checked. */
const TEST_REPORTS = ['tooling', 'unit', 'storybook', 'e2e'];

/**
 * @typedef {{
 *   date: string, profile: string, removed: string[],
 *   starter: { version: string, commit: string | null },
 *   project: { commit: string, uncommittedChanges: boolean } | null,
 * }} AdoptionRecord
 * @typedef {{
 *   starter: { version: string, source: string },
 *   groups: Record<string, { delete: string[] }>,
 *   profiles: Record<string, { files: string[] }>,
 *   adoption: AdoptionRecord | null,
 * }} Manifest
 * @typedef {{
 *   ok: boolean, mode: string, profile: string,
 *   steps: Array<{ id: string, status: string, durationMs: number }>,
 * }} VerifyReport
 */
/** @param {string} file @returns {unknown} */
export const readJson = (file) => parseJson(fs.readFileSync(file, 'utf8'));
/** @param {{ dir: string }} copy */
export const readManifest = ({ dir }) =>
  /** @type {Manifest} */ (readJson(path.join(dir, 'starter.manifest.json')));
/** @param {{ dir: string }} copy @returns {VerifyReport} */
export const readVerifyReport = ({ dir }) => {
  const file = path.join(dir, 'reports/verify/report.json');
  return fs.existsSync(file)
    ? /** @type {VerifyReport} */ (readJson(file))
    : { ok: false, mode: 'no report', profile: '', steps: [] };
};

/** What checks leave behind; coverage reports even quote the source. */
const OUTPUT =
  /^(?:coverage|dist[^/]*|playwright-report|storybook-static|test-results)\//;
/** Every file of a copy, without git, packages and reports. @param {string} dir @param {string} [at] @returns {string[]} */
export const filesOf = (dir, at = '') =>
  fs
    .readdirSync(path.join(dir, at), { withFileTypes: true })
    .flatMap((entry) => {
      const file = at ? `${at}/${entry.name}` : entry.name;
      if (['.git', 'node_modules', 'reports'].includes(file)) return [];
      return entry.isDirectory() ? filesOf(dir, file) : [file];
    });
/** The copy's contents, for "nothing changed" and "same result". @param {string} dir @param {string[]} [except] */
export const contentsOf = (dir, except = []) =>
  filesOf(dir)
    .filter((file) => !except.includes(file))
    .map(
      (file) =>
        `${file}\n${fs.readFileSync(path.join(dir, file)).toString('base64')}`,
    )
    .sort()
    .join('\n');

/**
 * Runs `pnpm adopt` with a preview first, and checks what it left behind.
 * @param {Context} context
 * @param {{ args: string[], profile?: string, removed: string[] }} adoption
 */
export const adopt = (
  { name, projectRoot, workspace, report },
  { args, profile = 'application', removed },
) => {
  const { dir } = workspace;
  const manifest = readManifest(workspace);
  const before = contentsOf(dir);
  /** @param {string[]} extra */
  const run = (extra) =>
    workspace.run('node', ['scripts/adopt.mjs', ...args, ...extra, '--json'], {
      quiet: true,
    });
  const preview = run(['--dry-run']);
  report.step(
    `${name}: the preview exits 0 and writes nothing`,
    preview.status === 0 && contentsOf(dir) === before,
    preview.output,
  );
  const applied = run([]);
  /** @param {string} output */
  const operations = (output) => {
    try {
      return JSON.stringify(
        /** @type {{ operations: unknown }} */ (parseJson(output)).operations,
      );
    } catch {
      return output;
    }
  };
  report.step(
    `${name}: pnpm adopt ${args.join(' ')} does exactly what the preview said`,
    applied.status === 0 &&
      operations(applied.output) === operations(preview.output),
    applied.output,
  );
  if (applied.status !== 0) {
    throw new Error('The copy was not adopted: nothing else to check in it.');
  }

  const gone = [...removed, 'maintenance'];
  const files = filesOf(dir);
  // A profile brings its own version of some files a group takes along.
  const supplied = new Set(
    (manifest.profiles[profile]?.files ?? [])
      .map((folder) => path.join(projectRoot, folder, 'files'))
      .filter((folder) => fs.existsSync(folder))
      .flatMap((folder) => filesOf(folder)),
  );
  const leftovers = gone.flatMap((group) =>
    (manifest.groups[group]?.delete ?? []).filter((target) =>
      files.some(
        (file) =>
          !supplied.has(file) &&
          (file === target || file.startsWith(`${target}/`)),
      ),
    ),
  );
  // The product keeps the design tasks of this folder, as examples.
  leftovers.push(
    ...files.filter(
      (file) =>
        file.startsWith('scripts/adoption/') &&
        !file.startsWith('scripts/adoption/design/tasks/'),
    ),
  );
  const marker = new RegExp(`starter:(?:${gone.join('|')})-(?:start|else|end)`);
  const marked = files.filter(
    (file) =>
      !OUTPUT.test(file) &&
      !file.startsWith('scripts/lib/adoption/') &&
      /\.(?:[cm]?[jt]sx?|ya?ml|html)$|^\.env/.test(file) &&
      marker.test(fs.readFileSync(path.join(dir, file), 'utf8')),
  );
  report.step(
    `${name}: no files or markers of ${gone.join(', ')} are left`,
    leftovers.length === 0 && marked.length === 0,
    [...leftovers, ...marked].join(', '),
  );

  const record = readManifest(workspace).adoption;
  report.step(
    `${name}: the manifest records the profile "${profile}" and starter ${manifest.starter.version}`,
    record?.profile === profile &&
      [...record.removed].sort().join() === [...gone].sort().join() &&
      record.starter.version === manifest.starter.version &&
      record.starter.commit === null &&
      /^[0-9a-f]{40}$/.test(record.project?.commit ?? '') &&
      record.project?.uncommittedChanges === false,
    JSON.stringify(record),
  );
};

/** Adds a folder's files to another folder. @param {string} from @param {string} to */
export const copyFolder = (from, to) =>
  fs.cpSync(from, to, { recursive: true });

/** Every environment names the product. @param {Workspace} workspace @param {string} appName */
export const brand = (workspace, appName) => {
  for (const file of fs.readdirSync(workspace.dir)) {
    if (!/^\.env\./.test(file)) continue;
    const target = path.join(workspace.dir, file);
    fs.writeFileSync(
      target,
      fs
        .readFileSync(target, 'utf8')
        .replace(/^VITE_APP_NAME=.*$/m, `VITE_APP_NAME=${appName}`),
    );
  }
};

/**
 * Runs generator commands the way a person does: previewed first, and
 * nothing left to do by hand.
 * @param {Context} context
 * @param {string[][]} commands
 */
export const generate = ({ name, workspace, report }, commands) => {
  for (const args of commands) {
    const before = workspace.snapshot();
    const run = (/** @type {string[]} */ ...extra) =>
      workspace.run('node', ['scripts/gen.mjs', ...args, ...extra], {
        quiet: true,
      });
    const preview = run('--dry-run');
    const wroteNothing = workspace.snapshot() === before;
    const result = run();
    report.step(
      `${name}: pnpm gen ${args.join(' ')} (previewed first)`,
      preview.status === 0 &&
        wroteNothing &&
        result.status === 0 &&
        !/manual/i.test(result.output),
      `${preview.output}\n${result.output}`,
    );
  }
};

/**
 * Puts a product's own code on top of what was generated (see
 * scripts/lib/overlay.mjs) and commits it.
 * @param {Context} context
 * @param {string} folder  in scripts/
 */
export const customize = (context, folder) => {
  const { name, projectRoot, workspace, report } = context;
  const overlayDir = path.join(projectRoot, 'scripts', folder);
  const overlay = /** @type {import('../lib/overlay.mjs').Overlay} */ (
    readJson(path.join(overlayDir, 'overlay.json'))
  );
  generate(context, overlay.generate ?? []);
  const { problems, write } = planOverlay({
    root: workspace.dir,
    overlayDir,
    overlay,
  });
  write?.();
  const steps = write
    ? [
        workspace.run('node', ['scripts/i18n-pseudo.mjs'], { quiet: true }),
        workspace.run('prettier', ['--write', 'src', 'e2e'], { quiet: true }),
        workspace.run('node', ['scripts/i18n-check.mjs', '--release'], {
          quiet: true,
        }),
      ]
    : [];
  report.step(
    `${name}: the product's own code and copy fit on top, every text translated`,
    problems.length === 0 && steps.every(({ status }) => status === 0),
    [...problems, ...steps.map(({ output }) => output)].join('\n'),
  );
  if (!write) {
    throw new Error(
      `The product was not customized. Compare what changed in the starter with scripts/${folder}/files, then record the new hashes in its overlay.json.\n${problems.join('\n')}`,
    );
  }
  workspace.commit('feat: make it ours');
};

/**
 * Keeps what a copy reported in reports/adoption/<scenario>/<state>.
 * @param {Context} context
 * @param {string} from  inside the copy's reports/
 * @param {string} state
 */
export const keepReports = ({ name, projectRoot, workspace }, from, state) => {
  const taken = path.join(workspace.dir, 'reports', from);
  // Nothing when the step before failed to start, which is reported already.
  if (!fs.existsSync(taken)) return;
  const target = path.join(projectRoot, 'reports/adoption', name, state);
  fs.rmSync(target, { recursive: true, force: true });
  copyFolder(taken, target);
  console.log(
    `[adopt:check] ${name}: kept in ${path.relative(projectRoot, target)}`,
  );
};

/**
 * Runs browser tests of the copy and expects at least `least` to pass.
 * @param {Context} context
 * @param {{ what: string, least: number, projects?: string[], files?: string[] }} options
 */
export const runJourneys = (
  { name, workspace, report },
  { what, least, projects = [], files = [] },
) => {
  const json = path.join(workspace.dir, 'reports/journeys.json');
  fs.rmSync(json, { force: true });
  const { status, output } = workspace.run(
    'pnpm',
    [
      ...['exec', 'playwright', 'test', ...files],
      ...projects.flatMap((project) => ['--project', project]),
      ...['--reporter', 'line,json'],
    ],
    { quiet: true, env: { PLAYWRIGHT_JSON_OUTPUT_FILE: json } },
  );
  const stats = fs.existsSync(json)
    ? /** @type {{ stats: Record<string, number> }} */ (readJson(json)).stats
    : {};
  const { expected = 0, skipped = 0 } = stats;
  report.step(
    `${name}: ${what} (${expected} passed, ${skipped} skipped)`,
    status === 0 && expected >= least,
    output.slice(-6000),
  );
};

/**
 * Runs the product's `pnpm verify` and reads its report: it must have run
 * as a product, with every step this file expects, and each must pass.
 * `skip` is the public --skip option, for steps the other scenarios cover.
 * @param {Context} context
 * @param {{ skip?: string[], extraSteps?: string[] }} [options]
 */
export const verifyProduct = (
  { name, workspace, report },
  { skip = [], extraSteps = [] } = {},
) => {
  const args = skip.length ? ['verify', '--skip', skip.join(',')] : ['verify'];
  console.log(`[adopt:check] ${name}: pnpm ${args.join(' ')} …`);
  const result = workspace.run('pnpm', args, { quiet: true });
  const reports = path.join(workspace.dir, 'reports/verify');
  const verified = readVerifyReport(workspace);
  const { steps } = verified;
  const seconds = Math.round(
    steps.reduce((sum, step) => sum + step.durationMs, 0) / 1000,
  );
  report.step(
    `${name}: the product passes its own pnpm ${args.join(' ')} (${steps.filter((s) => s.status === 'passed').length} steps, ${seconds} s)`,
    result.status === 0 && verified.ok,
    result.output.slice(-6000),
  );

  const expected = [...PRODUCT_STEPS, ...extraSteps].sort();
  const ran = steps.filter((step) => step.status !== 'skipped');
  /** @param {string} step the number of tests its report counts */
  const testsIn = (step) => {
    const json = path.join(reports, `${step}.json`);
    if (!fs.existsSync(json)) return 0;
    const { stats, numTotalTests } =
      /** @type {{ stats?: { expected: number, unexpected: number, flaky: number }, numTotalTests?: number }} */ (
        readJson(json)
      );
    return stats
      ? stats.expected + stats.unexpected + stats.flaky
      : (numTotalTests ?? 0);
  };
  const empty = TEST_REPORTS.filter(
    (step) => !skip.includes(step) && !testsIn(step),
  );
  report.step(
    `${name}: its report lists every product step, none missing or empty`,
    verified.mode === 'product' &&
      steps
        .map((step) => step.id)
        .sort()
        .join() === expected.join() &&
      ran
        .map((step) => step.id)
        .sort()
        .join() === expected.filter((id) => !skip.includes(id)).join() &&
      empty.length === 0,
    `mode ${verified.mode}; steps ${steps.map((s) => `${s.id}:${s.status}`).join(', ')}; no tests in: ${empty.join(', ') || '—'}`,
  );
};
