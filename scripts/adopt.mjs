#!/usr/bin/env node
// @ts-check
/**
 * Turns the starter into your product (docs/adoption.md).
 *
 *   pnpm adopt [--profile application|public|mixed] [--remove-demo] [--remove-reference]
 *   pnpm adopt --after-update
 *
 * --profile           What the product is; chosen once, with the first run
 *                     (default: application).
 * --remove-demo       DemoHub, demo auth, public onboarding preview, the demo
 *                     build and its GitHub Pages workflow.
 * --remove-reference  The Resource reference feature (keep it until your
 *                     first real feature follows its patterns).
 * --after-update      In a product that took newer starter files: resolve the
 *                     starter: markers they brought, remove what they brought
 *                     of removed groups, and bring the adoption record up to
 *                     date.
 * --dry-run           Print the plan without writing anything.
 * --json              Print the plan as JSON (with or without --dry-run).
 *
 * Groups are declared in starter.manifest.json and marked in shared files
 * with `starter:<group>-start|else|end` comments (lib/adoption/markers.mjs).
 * The plan (lib/adoption/plan.mjs) skips groups that are already removed and
 * refuses to touch anything that is not the starter's unchanged code; the
 * preview is the plan the run applies, all or nothing (lib/adoption/apply.mjs).
 *
 * Exit codes: 0 done or nothing to do, 1 refused or failed (nothing changed),
 * 2 wrong usage or an invalid manifest. `pnpm adopt:check` proves the result
 * in temporary copies (starter only).
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import {
  applyOperations,
  recoverInterrupted,
  WORK_DIR,
} from './lib/adoption/apply.mjs';
import { groupEffects, planAdoption } from './lib/adoption/plan.mjs';
import { loadProjectOrExit, MANIFEST_FILE, PROFILES } from './lib/project.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const project = loadProjectOrExit(root, 'adopt');
const groupFlags = Object.entries(project.groups).flatMap(([name, group]) =>
  group.flag ? [{ name, option: group.flag.replace(/^--/, '') }] : [],
);

/** @param {string} message @returns {never} */
const usageError = (message) => {
  console.error(`[adopt] ${message}\nRun \`pnpm adopt --help\`.`);
  process.exit(2);
};
const parse = () => {
  try {
    return parseArgs({
      options: {
        .../** @type {Record<string, { type: 'boolean' }>} */ (
          Object.fromEntries(
            groupFlags.map(({ option }) => [option, { type: 'boolean' }]),
          )
        ),
        profile: { type: 'string' },
        'after-update': { type: 'boolean' },
        'dry-run': { type: 'boolean' },
        json: { type: 'boolean' },
        help: { type: 'boolean' },
      },
    }).values;
  } catch (error) {
    return usageError(error instanceof Error ? error.message : String(error));
  }
};
const values = /** @type {Record<string, string | boolean | undefined>} */ (
  parse()
);
const json = values.json === true;
const dryRun = values['dry-run'] === true;
const groups = groupFlags
  .filter(({ option }) => values[option])
  .map(({ name }) => name);
const profile = PROFILES.find((name) => name === values.profile);
if (values.profile !== undefined && !profile) {
  usageError(
    `Unknown profile "${String(values.profile)}": use ${PROFILES.join(', ')}.`,
  );
}

if (values.help || (!groups.length && !profile && !values['after-update'])) {
  console.log(
    'Usage: pnpm adopt [--profile <name>] [--remove-demo] [--remove-reference] [--dry-run] [--json]\n       pnpm adopt --after-update [--dry-run]\n',
  );
  console.log(
    `This is ${project.mode === 'starter' ? 'the starter (not adopted yet)' : `a product: "${project.profile}" profile, adopted ${project.adoption?.date ?? ''}, removed ${project.removed.join(', ') || 'nothing'}`}.\n`,
  );
  for (const name of PROFILES) {
    const definition = project.profiles[name];
    if (definition)
      console.log(`  --profile ${name.padEnd(12)} ${definition.description}`);
  }
  for (const group of Object.values(project.groups)) {
    if (group.flag)
      console.log(`  ${group.flag.padEnd(22)} ${group.description}`);
  }
  console.log(
    `  ${'--after-update'.padEnd(22)} After taking newer starter files into a product: remove what they brought of removed groups.`,
  );
  process.exit(values.help ? 0 : 1);
}
if (values['after-update'] && project.mode === 'starter') {
  usageError('--after-update is for products; this is the starter itself.');
}

// An earlier run that was killed is undone first, never built upon.
const recovery = recoverInterrupted(root);
if (recovery.blocked.length) {
  console.error(
    `[adopt] An earlier run was interrupted, and these files changed since, so they were not put back: ${recovery.blocked.join(', ')}.\nTheir originals are in ${WORK_DIR}/old. Sort them out, delete ${WORK_DIR}, then run the command again.`,
  );
  process.exit(1);
}
if (recovery.recovered) {
  console.error(
    '[adopt] An earlier run was interrupted: its changes were undone before starting.',
  );
}

const plan = await planAdoption({
  root,
  request: { groups, profile, afterUpdate: values['after-update'] === true },
});
const { operations, conflicts, pending, already } = plan;

const NEXT = {
  application: [
    'pnpm validate, then pnpm verify (what CI runs)',
    'your real sign-in (docs/recipes/real-auth-adapter.md) and VITE_API_BASE_URL',
  ],
  public: ['pnpm validate, then pnpm verify (what CI runs)'],
  mixed: [
    'pnpm validate, then pnpm verify (what CI runs)',
    'your real sign-in (docs/recipes/real-auth-adapter.md) and VITE_API_BASE_URL',
  ],
};
const next =
  plan.status === 'ready' && !values['after-update']
    ? [...NEXT[plan.profile], 'docs/adoption.md for the rest of the checklist']
    : plan.status === 'ready'
      ? ['pnpm validate']
      : [];

/** What goes, what stays, and how to remove the rest later: one line each. */
const effects = () =>
  groupEffects(plan).map(
    ({ verb, name, note }) =>
      `  ${verb.padEnd(8)} ${name}: ${project.groups[name]?.description ?? ''}${note ? ` (${note})` : ''}`,
  );

/**
 * A folder that goes as a whole is one line; `--json` lists every file.
 * @param {typeof operations} list
 */
const byFolder = (list) => {
  // Of the groups that go now (again), the outermost folder first.
  const folders = [...pending, ...project.removed]
    .flatMap((name) => project.groups[name]?.delete ?? [])
    .sort((a, b) => a.length - b.length);
  /** @type {Map<string, { kind: string, path: string, details: string[], files: number }>} */
  const rows = new Map();
  for (const { kind, path: file, details } of list) {
    const folder =
      kind === 'delete'
        ? folders.find((entry) => file.startsWith(`${entry}/`))
        : undefined;
    const key = folder ? `${folder}/` : file;
    const row = rows.get(key);
    if (row) row.files += 1;
    else rows.set(key, { kind, path: key, details, files: folder ? 1 : 0 });
  }
  return [...rows.values()].map(({ files, details, ...row }) => ({
    ...row,
    details: files
      ? [`${files} file${files === 1 ? '' : 's'}, ${details.join(', ')}`]
      : details,
  }));
};

if (json) {
  console.log(
    JSON.stringify(
      {
        status: plan.status,
        applied: plan.status === 'ready' && !dryRun,
        mode: project.mode,
        profile: plan.profile,
        removing: pending,
        alreadyRemoved: already,
        operations: operations.map(({ kind, path: file, details }) => ({
          kind,
          path: file,
          details,
        })),
        conflicts,
        next,
      },
      null,
      2,
    ),
  );
} else if (plan.status === 'nothing') {
  console.log(
    `[adopt] Nothing to do: ${already.length ? `${already.join(', ')} already removed (adopted ${project.adoption?.date ?? ''})` : 'the project already matches its record'}. No file changed.`,
  );
} else if (plan.status === 'refused') {
  console.error(
    `[adopt] Refused: ${conflicts.length} problem(s), nothing was changed.\n`,
  );
  /** @type {Map<string, typeof conflicts>} */
  const byFix = new Map();
  for (const conflict of conflicts) {
    byFix.set(conflict.fix, [...(byFix.get(conflict.fix) ?? []), conflict]);
  }
  for (const [fix, list] of byFix) {
    for (const { path: file, line, message } of list) {
      console.error(`  ✗ ${file}${line ? `:${line}` : ''} ${message}`);
    }
    console.error(`    → ${fix}\n`);
  }
} else {
  if (project.mode === 'starter') {
    console.log(
      `[adopt] Profile "${plan.profile}": ${project.profiles[plan.profile]?.description ?? ''}`,
    );
  }
  for (const line of effects()) console.log(line);
  console.log(dryRun ? '\nDry run. It would:' : '');
  for (const { kind, path: file, details } of byFolder(operations)) {
    console.log(
      `  ${kind.padEnd(7)} ${file}${details.length ? `  (${details.join('; ')})` : ''}`,
    );
  }
}

if (plan.status === 'refused') process.exit(1);
if (plan.status === 'nothing') process.exit(0);
if (dryRun) {
  if (!json) {
    console.log(
      '\n[adopt] Nothing was changed. Every file by name: add --json.',
    );
  }
  process.exit(0);
}

try {
  applyOperations(root, operations);
} catch (error) {
  console.error(
    `[adopt] Failed: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exit(1);
}
if (!json) {
  console.log(
    `\n[adopt] Done: ${operations.length} file(s), recorded in ${MANIFEST_FILE}. Next:`,
  );
  for (const [index, step] of next.entries()) {
    console.log(`  ${index + 1}. ${step}`);
  }
}
