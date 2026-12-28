#!/usr/bin/env node
// @ts-check
/**
 * Evaluates what the platform does for somebody with a task
 * (docs/evaluation.md). Starter only, and never part of `pnpm verify` or CI.
 *
 *   pnpm eval [--task <id>]… [--baseline <git ref>] [--quick] [--keep]
 *       The scripted part, in temporary copies: every task with the
 *       documented commands, then with the rest of a prepared solution;
 *       the baseline is an export of another revision. --quick leaves out
 *       `pnpm validate`, --keep leaves the copies. Results:
 *       reports/evaluation/<time>/{report.md,report.json}.
 *   pnpm eval prepare <task> <folder> [--baseline <git ref>]
 *       A folder for a person or an agent: the project as the task finds
 *       it, and TASK.md.
 *   pnpm eval score <task> <folder> [--quick] [--json]
 *       Holds such a folder against the task when somebody has finished.
 *   pnpm eval --list
 *
 * Exit codes: 0 done (also with expectations that are not met: they are the
 * result), 1 something could not be run, 2 wrong usage.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { askCatalog, probeAdoption } from './evaluation/probes.mjs';
import { toMarkdown } from './evaluation/report.mjs';
import {
  openRevision,
  prepareFolder,
  runTask,
  scoreFolder,
} from './evaluation/run.mjs';
import { STARTS, TASKS } from './evaluation/tasks.mjs';
import { loadProjectOrExit } from './lib/project.mjs';
import { createReport } from './lib/workspace.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
if (loadProjectOrExit(root, 'eval').mode !== 'starter') {
  console.error('[eval] This is a product: only the starter evaluates itself.');
  process.exit(2);
}

/** @param {string} message @returns {never} */
const usage = (message) => {
  console.error(
    `[eval] ${message}\nUsage: pnpm eval [--task <id>]… [--baseline <ref>] [--quick] [--keep]\n       pnpm eval prepare <task> <folder> [--baseline <ref>]\n       pnpm eval score <task> <folder> [--quick] [--json]\n       pnpm eval --list`,
  );
  process.exit(2);
};
const { values, positionals } = (() => {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        task: { type: 'string', multiple: true, default: [] },
        baseline: { type: 'string' },
        quick: { type: 'boolean', default: false },
        keep: { type: 'boolean', default: false },
        json: { type: 'boolean', default: false },
        list: { type: 'boolean', default: false },
      },
    });
  } catch (error) {
    return usage(error instanceof Error ? error.message : String(error));
  }
})();

/** @param {string | undefined} ref */
const open = (ref) => {
  try {
    return openRevision(root, ref);
  } catch (error) {
    return usage(error instanceof Error ? error.message : String(error));
  }
};

/** @param {string | undefined} id */
const taskOf = (id) =>
  TASKS.find((task) => task.id === id) ??
  usage(`"${id}" is not a task. ${TASKS.map((task) => task.id).join(', ')}`);

const [action, id, folder] = positionals;
if (values.list) {
  for (const { id: name, title, start } of TASKS) {
    console.log(
      `  ${name.padEnd(27)} ${title}\n${' '.repeat(30)}starts from ${STARTS[start].what}`,
    );
  }
} else if (action === 'prepare') {
  if (!folder) usage('Name a task and a folder.');
  const revision = open(values.baseline);
  try {
    prepareFolder({
      projectRoot: root,
      revision,
      task: taskOf(id),
      folder: path.resolve(folder),
    });
  } finally {
    revision.remove();
  }
  console.log(
    `[eval] ${path.resolve(folder)} is ready; the task is in TASK.md.`,
  );
} else if (action === 'score') {
  if (!folder) usage('Name a task and a folder.');
  const score = scoreFolder({
    projectRoot: root,
    dir: path.resolve(folder),
    task: taskOf(id),
    withChecks: !values.quick,
  });
  if (values.json) console.log(JSON.stringify(score, null, 2));
  else {
    const { counts, checks } = score;
    for (const { what, status, detail } of score.expectations) {
      console.log(
        `  ${status.padEnd(10)} ${what}${detail ? `\n${' '.repeat(13)}${detail}` : ''}`,
      );
    }
    console.log(
      `\n[eval] ${counts.fulfilled} of ${counts.total} work, ${counts.missing} missing, ${counts.broken} broken. pnpm validate: ${checks ? (checks.passed ? 'passes' : `fails (${checks.failed.join(', ')})`) : 'not run'}. Everything measured: --json.`,
    );
  }
} else if (action) {
  usage(`"${action}" is not something to do.`);
} else {
  const tasks = values.task.length ? values.task.map(taskOf) : TASKS;
  const report = createReport('eval');
  const startedAt = new Date();
  const revisions = [undefined, ...(values.baseline ? [values.baseline] : [])]
    .map(open)
    .map((revision) => {
      /** @type {import('./evaluation/report.mjs').RevisionResult} */
      const about = {
        name: revision.name,
        commit: revision.commit,
        results: [],
        notRun: [],
        catalog: askCatalog(
          revision,
          tasks.flatMap(({ questions }) => questions),
        ),
        adoption: probeAdoption(revision),
      };
      for (const task of tasks) {
        console.log(`\n[eval] ${task.id}, ${revision.name}`);
        const { results, notRun } = runTask({
          projectRoot: root,
          revision,
          task,
          report,
          withChecks: !values.quick,
          keep: values.keep,
        });
        for (const { stage, counts } of results) {
          console.log(
            `[eval] ${task.id}, ${revision.name}, ${stage}: ${counts.fulfilled} of ${counts.total} work, ${counts.missing} missing, ${counts.broken} broken`,
          );
        }
        about.results.push(...results);
        if (notRun) about.notRun.push({ task: task.id, why: notRun });
      }
      revision.remove();
      return about;
    });
  const evaluation = {
    startedAt: startedAt.toISOString(),
    seconds: Math.round((Date.now() - startedAt.getTime()) / 1000),
    tasks: tasks.map(({ id: name, title }) => ({ id: name, title })),
    revisions,
  };
  const target = path.join(
    root,
    'reports/evaluation',
    startedAt.toISOString().slice(0, 16).replace(/[-:]/g, ''),
  );
  fs.mkdirSync(target, { recursive: true });
  fs.writeFileSync(
    path.join(target, 'report.json'),
    `${JSON.stringify(evaluation, null, 2)}\n`,
  );
  fs.writeFileSync(path.join(target, 'report.md'), toMarkdown(evaluation));
  console.log(`\n[eval] ${path.relative(root, target)}/report.md`);
  report.finish();
}
