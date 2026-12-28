// @ts-check
/**
 * Runs the tasks of tasks.mjs in disposable copies of a revision, and
 * scores a folder somebody finished. Everything happens in temporary
 * folders or in the folder that is named; the checkout is only read.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { brand, customize, generate, readJson } from '../adoption/harness.mjs';
import {
  COMMANDS as INVOICE_COMMANDS,
  customizeInvoices,
} from '../adoption/invoices.mjs';
import { formatDiagnostic } from '../lib/diagnostics.mjs';
import { createReport, createWorkspace } from '../lib/workspace.mjs';

import {
  bundleOf,
  changesSince,
  packagesSince,
  reuseOf,
  scopeOf,
  startOf,
  untranslatedSince,
} from './measure.mjs';
import { countOf, expectationsOf, flawsOf } from './score.mjs';
import { STARTS } from './tasks.mjs';

/**
 * @typedef {import('./tasks.mjs').Task} Task
 * @typedef {import('./tasks.mjs').Command} Command
 * @typedef {ReturnType<typeof createWorkspace>} Workspace
 * @typedef {import('./score.mjs').Expectation} Expectation
 * @typedef {{ name: string, commit: string, root: string, isCurrent: boolean, remove: () => void }} Revision
 *
 * @typedef {{
 *   expectations: Expectation[],
 *   counts: ReturnType<typeof countOf>,
 *   scope: ReturnType<typeof scopeOf>,
 *   reuse: ReturnType<typeof reuseOf>,
 *   packages: string[],
 *   untranslated: string[],
 *   bundle: ReturnType<typeof bundleOf> | null,
 *   checks: { passed: boolean, seconds: number, failed: string[], problems: string[] } | null,
 * }} Score
 * @typedef {{
 *   task: string, stage: 'commands' | 'complete',
 *   start: string, used: string[], refused: string[], manual: string[],
 * } & Score} StageResult
 */

const PORT = Number(process.env.EVAL_PORT ?? 5290);

/** @param {string} root @param {string[]} args */
const git = (root, args) => {
  const { status, stdout, stderr } = spawnSync('git', args, {
    cwd: root,
    maxBuffer: 1024 * 1024 * 1024,
  });
  if (status !== 0) throw new Error(`git ${args.join(' ')}: ${String(stderr)}`);
  return stdout;
};

/** Installs what the lockfile names, from the local store where it can. @param {string} dir */
const install = (dir) => {
  const { status, stderr, stdout } = spawnSync(
    'pnpm',
    ['install', '--frozen-lockfile', '--prefer-offline', '--ignore-scripts'],
    { cwd: dir, encoding: 'utf8' },
  );
  if (status !== 0) throw new Error(`pnpm install failed: ${stdout}${stderr}`);
};

/** What the checkout is based on; a download has no history. @param {string} root */
const commitOf = (root) => {
  try {
    const head = String(git(root, ['rev-parse', 'HEAD'])).trim();
    const changes = String(git(root, ['status', '--porcelain'])).trim();
    return changes ? `${head.slice(0, 7)} with local changes` : head;
  } catch {
    return 'not in Git';
  }
};

/**
 * The checkout as it is, or an export of another revision with the packages
 * of its own lockfile.
 * @param {string} projectRoot
 * @param {string | undefined} ref
 * @returns {Revision}
 */
export const openRevision = (projectRoot, ref) => {
  if (!ref) {
    return {
      name: 'this checkout',
      commit: commitOf(projectRoot),
      root: projectRoot,
      isCurrent: true,
      remove: () => undefined,
    };
  }
  const commit = String(
    git(projectRoot, ['rev-parse', '--verify', `${ref}^{commit}`]),
  ).trim();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'starter-eval-export-'));
  const { status } = spawnSync('tar', ['-xf', '-', '-C', root], {
    input: git(projectRoot, ['archive', '--format=tar', commit]),
  });
  if (status !== 0) throw new Error(`Could not export ${ref}.`);
  install(root);
  return {
    name: ref,
    commit,
    root,
    isCurrent: false,
    remove: () => fs.rmSync(root, { recursive: true, force: true }),
  };
};

/**
 * Runs the first command a revision accepts.
 * @param {Workspace} workspace
 * @param {string} script
 * @param {Command[]} alternatives
 */
const runFirstAccepted = (workspace, script, alternatives) => {
  /** @type {string[]} */
  const refused = [];
  let why = '';
  for (const args of alternatives) {
    const run = (/** @type {string[]} */ ...extra) =>
      workspace.run('node', [script, ...args, ...extra], { quiet: true });
    const preview = run('--dry-run');
    if (preview.status !== 0) {
      refused.push(args.join(' '));
      why = preview.output;
      continue;
    }
    const { status, output } = run();
    if (status !== 0) throw new Error(output);
    return { used: args.join(' '), refused, output };
  }
  return { used: null, refused, output: why };
};

/**
 * A copy of the revision, adopted, as the task finds it; null when the
 * revision has no such state. One commit: the start of the task.
 * @param {Revision} revision
 * @param {Task} task
 * @param {ReturnType<typeof createReport>} report
 */
export const startTask = (revision, task, report) => {
  const start = STARTS[task.start];
  if (start.product && !revision.isCurrent) return null;
  const workspace = createWorkspace(revision.root, `starter-eval-${task.id}-`, {
    git: true,
  });
  try {
    const adopted = runFirstAccepted(
      workspace,
      'scripts/adopt.mjs',
      start.adopt,
    );
    if (adopted.used === null) {
      throw new Error(`The copy could not be adopted:\n${adopted.output}`);
    }
    if (start.product) {
      const context = {
        name: task.id,
        projectRoot: revision.root,
        workspace,
        report,
      };
      brand(workspace, 'Ledgerly');
      generate(context, INVOICE_COMMANDS);
      customizeInvoices(context);
    }
    restart(workspace.dir);
    return { workspace, adopted };
  } catch (error) {
    workspace.cleanup();
    throw error;
  }
};

/** Makes the present state the first and only commit. @param {string} dir */
export const restart = (dir) => {
  fs.rmSync(path.join(dir, '.git'), { recursive: true, force: true });
  git(dir, ['init', '--quiet']);
  git(dir, ['add', '--all']);
  git(dir, [
    ...['-c', 'user.name=evaluation', '-c', 'user.email=evaluation@localhost'],
    ...['-c', 'commit.gpgsign=false'],
    ...['commit', '--quiet', '--no-verify', '-m', 'chore: start of the task'],
  ]);
};

/**
 * Runs a command of a folder, without the settings of whoever runs this.
 * @param {string} dir
 * @param {string} command
 * @param {string[]} args
 * @param {Record<string, string>} [env]
 */
const runIn = (dir, command, args, env = {}) => {
  const began = Date.now();
  const own = Object.entries(process.env).filter(
    ([name]) => !/^(?:VITE_|EVAL_|BASE_PATH$)/.test(name),
  );
  const { status, stdout, stderr } = spawnSync(command, args, {
    cwd: dir,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    env: { ...Object.fromEntries(own), CI: 'true', FORCE_COLOR: '0', ...env },
  });
  return {
    status: status ?? 1,
    output: `${stdout}${stderr}`,
    seconds: Math.round((Date.now() - began) / 1000),
  };
};

/**
 * Builds a folder and holds it against the brief.
 * @param {{
 *   projectRoot: string, dir: string, task: Task,
 *   isGenerated?: boolean, withChecks?: boolean,
 * }} input
 * @returns {Score}
 */
export const scoreFolder = ({
  projectRoot,
  dir,
  task,
  isGenerated = false,
  withChecks = true,
}) => {
  const base = startOf(dir);
  const dist = path.join(dir, 'dist');
  fs.rmSync(dist, { recursive: true, force: true });
  const api = { VITE_API_BASE_URL: '/api' };
  /** @type {Expectation[]} */
  const expectations = [];
  let build = runIn(dir, 'pnpm', ['build'], task.needsApi ? api : {});
  if (!task.needsApi) {
    expectations.push({
      what: 'it builds without any configuration',
      status: build.status === 0 ? 'fulfilled' : 'missing',
      detail: build.status === 0 ? '' : 'a build without settings',
    });
    // The rest can still be seen with the setting it asks for.
    if (build.status !== 0) build = runIn(dir, 'pnpm', ['build'], api);
  }
  if (build.status !== 0) {
    expectations.push({
      what: 'it builds',
      status: 'broken',
      detail: build.output.slice(-1500),
    });
  } else {
    expectations.push(...askOracle(projectRoot, dir, task, isGenerated));
  }

  const changes = changesSince(dir, base);
  const checks = withChecks ? runIn(dir, 'pnpm', ['validate']) : null;
  return {
    expectations,
    counts: countOf(expectations),
    scope: scopeOf(changes),
    reuse: reuseOf(
      changes
        .filter(({ file }) => fs.existsSync(path.join(dir, file)))
        .map(({ file }) => ({
          file,
          text: fs.readFileSync(path.join(dir, file), 'utf8'),
        })),
    ),
    packages: packagesSince(dir, base),
    untranslated: untranslatedSince(dir, base),
    bundle: build.status === 0 ? bundleOf(dist) : null,
    checks: checks && {
      passed: checks.status === 0,
      seconds: checks.seconds,
      ...failuresOf(dir),
    },
  };
};

/**
 * The checks that failed and what they found, from the report of the run.
 * @param {string} dir
 * @returns {{ failed: string[], problems: string[] }}
 */
const failuresOf = (dir) => {
  const file = path.join(dir, 'reports/verify/report.json');
  if (!fs.existsSync(file)) return { failed: ['no report'], problems: [] };
  const { steps } =
    /** @type {{ steps: Array<{ id: string, status: string, diagnostics?: import('../lib/diagnostics.mjs').Diagnostic[] }> }} */ (
      readJson(file)
    );
  const failed = steps.filter(({ status }) => status === 'failed');
  return {
    failed: failed.map(({ id }) => id),
    problems: failed.flatMap(({ id, diagnostics = [] }) =>
      diagnostics
        .slice(0, 10)
        .map((found) => `${id}: ${formatDiagnostic(found)}`),
    ),
  };
};

/**
 * @param {string} projectRoot
 * @param {string} dir
 * @param {Task} task
 * @param {boolean} isGenerated
 */
const askOracle = (projectRoot, dir, task, isGenerated) => {
  const results = path.join(dir, 'reports/oracle.json');
  fs.rmSync(results, { force: true });
  const { output } = runIn(
    projectRoot,
    'pnpm',
    [
      ...['exec', 'playwright', 'test', `${task.id}.spec.ts`],
      ...['--config', 'scripts/evaluation/oracles/playwright.config.ts'],
      ...['--reporter', 'json'],
    ],
    {
      EVAL_DIR: dir,
      EVAL_PORT: String(PORT),
      EVAL_FIELDS: isGenerated ? 'generated' : '',
      PLAYWRIGHT_JSON_OUTPUT_FILE: results,
    },
  );
  const expectations = fs.existsSync(results)
    ? expectationsOf(
        /** @type {import('./score.mjs').Suite} */ (readJson(results)),
      )
    : [];
  if (!expectations.length) {
    throw new Error(`The oracle did not run: ${output.slice(-3000)}`);
  }
  return expectations;
};

/**
 * The scripted run of a task: first only the documented commands, then,
 * where there is one, the rest of a solution. That was written for this
 * checkout, so another revision has the first stage only.
 * @param {{
 *   projectRoot: string, revision: Revision, task: Task,
 *   report: ReturnType<typeof createReport>, withChecks: boolean, keep: boolean,
 * }} input
 * @returns {{ results: StageResult[], notRun: string | null }}
 */
export const runTask = ({
  projectRoot,
  revision,
  task,
  report,
  withChecks,
  keep,
}) => {
  const started = startTask(revision, task, report);
  if (!started) {
    return {
      results: [],
      notRun: `it cannot start with ${STARTS[task.start].what}`,
    };
  }
  const { workspace, adopted } = started;
  try {
    const ran = task.commands.map((alternatives) =>
      runFirstAccepted(workspace, 'scripts/gen.mjs', alternatives),
    );
    const about = {
      task: task.id,
      start: `pnpm adopt ${adopted.used}`,
      used: ran.flatMap(({ used }) => (used ? [`pnpm gen ${used}`] : [])),
      refused: [
        ...adopted.refused.map((args) => `pnpm adopt ${args}`),
        ...ran.flatMap(({ refused }) =>
          refused.map((args) => `pnpm gen ${args}`),
        ),
      ],
      manual: ran.flatMap(({ output }) =>
        [...output.matchAll(/^\s+manual\s+(.+)$/gm)].map(
          ([, step = '']) => step,
        ),
      ),
    };
    /** @type {StageResult[]} */
    const results = [];
    const { dir } = workspace;
    const add = (/** @type {StageResult} */ result) => {
      results.push(result);
      if (!revision.isCurrent) return;
      const flaws = flawsOf(result);
      report.step(
        `${task.id}: ${result.stage === 'commands' ? 'nothing is wrong with what the commands give' : 'with the rest of the solution everything works'}`,
        !flaws.length,
        flaws.join('\n'),
      );
    };
    if (task.commands.length) {
      add({
        ...about,
        stage: 'commands',
        ...scoreFolder({
          projectRoot,
          dir,
          task,
          isGenerated: true,
          withChecks,
        }),
      });
    }
    if (task.solution && revision.isCurrent) {
      const context = { name: task.id, projectRoot, workspace, report };
      if (task.solution === 'adoption/product') customizeInvoices(context);
      else customize(context, task.solution);
      add({
        ...about,
        stage: 'complete',
        ...scoreFolder({ projectRoot, dir, task, withChecks }),
      });
    }
    return {
      results,
      notRun: revision.isCurrent
        ? null
        : 'the rest of the solution is written for this checkout',
    };
  } finally {
    if (keep) console.log(`[eval] Kept ${workspace.dir}`);
    else workspace.cleanup();
  }
};

/**
 * A folder for a person or an agent: the start of the task with packages of
 * its own, and the brief in TASK.md. Nothing in it says how it is judged.
 * @param {{ projectRoot: string, revision: Revision, task: Task, folder: string }} input
 */
export const prepareFolder = ({ revision, task, projectRoot, folder }) => {
  if (fs.existsSync(folder) && fs.readdirSync(folder).length) {
    throw new Error(`${folder} is not empty.`);
  }
  const started = startTask(revision, task, createReport('eval'));
  if (!started) {
    throw new Error(
      `${revision.name} has no ${STARTS[task.start].what}, which this task starts from.`,
    );
  }
  const { workspace } = started;
  fs.cpSync(workspace.dir, folder, {
    recursive: true,
    filter: (source) =>
      !['node_modules', '.git', 'reports'].includes(
        path.relative(workspace.dir, source),
      ),
  });
  workspace.cleanup();
  fs.copyFileSync(
    path.join(projectRoot, `scripts/evaluation/briefs/${task.id}.md`),
    path.join(folder, 'TASK.md'),
  );
  restart(folder);
  install(folder);
};
