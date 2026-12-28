#!/usr/bin/env node
// @ts-check
/**
 * Scaffolds code that follows the project's conventions (`pnpm gen`, see
 * `pnpm gen --help` and docs/recipes/README.md).
 *
 * Safety: names and paths are validated, existing files are never
 * overwritten, existing translations are never replaced or reshaped, and
 * the complete, formatted result is computed before the first write
 * (scripts/lib/generator.mjs), which then happens entirely or not at all.
 * Registrations use `starter:gen` markers in the existing registries; when
 * an optional one was removed, the step is reported as manual.
 *
 * Exit code: 0 the plan is valid (dry run) or applied; 1 refused, nothing
 * changed; 2 not a valid command; 3 a write failed and was undone.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import {
  componentPlan,
  featurePlan,
  flowPlan,
  viewPlan,
} from './generators/index.mjs';
import { recoverInterrupted, WORK_DIR } from './lib/adoption/apply.mjs';
import { PlanError, planReport, runPlan } from './lib/generator.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const usage = `Usage: pnpm gen <kind> <name> [options] [--dry-run] [--json]

  feature <name> [--entity <Name>] [--pattern list|collection|crud|upload]
          [--no-delete] [--parent <collection>]
      src/features/<name>: schemas, endpoints, queries, components, mocks,
      tests and copy.
        list        (default) one panel with loading, error, empty, success
        collection  search, filter, sort and pages, plus a record page; read-only
        crud        collection plus create, edit and delete with confirmation
                    (--no-delete leaves deletion out everywhere)
        upload      a list of files and a way to add one: cancel, retry, limits
                    (--parent invoices: the files of one invoice)
  view <Name> --group user|public|guest [--path /x] [--feature <name>]
       [--entry list|detail] [--nav] [--eager]
      A page, its path and its route (lazy unless --eager).
        --group         user: signed-in; public: everyone, before and after
                        signing in; guest: signed-out visitors only
        --feature       show the feature's list: its …Collection or …Panel
        --entry detail  show one record instead (its …Record): the path needs
                        one parameter, e.g. --path '/invoices/:id'
        --nav           link it from the navigation of its group
  component <Name> [--feature <name>] [--logic]
      Shared UI with a story, or a component of one feature with a test.
  flow <id> --group user|public|guest --steps a,b,c
      A multi-step journey with progress and Back.

  --dry-run            show exactly what would change; write nothing
  --json               the plan or result as JSON (docs/recipes/README.md)
  --label pt-BR=Faturas  the name in another language (feature, view;
                       repeatable); otherwise it is recorded as to translate

Example, a complete workspace for one kind of record:
  pnpm gen feature invoices --entity Invoice --pattern crud
  pnpm gen view Invoices --group user --feature invoices --nav
  pnpm gen view InvoiceDetail --group user --path '/invoices/:id' --feature invoices --entry detail`;

const planners = {
  feature: featurePlan,
  component: componentPlan,
  view: viewPlan,
  flow: flowPlan,
};

const json = process.argv.includes('--json');

/** @param {import('./lib/generator.mjs').PlanReport} report */
const print = (report) => {
  if (json) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }
  if (report.status === 'refused' || report.status === 'failed') {
    for (const { message } of report.conflicts) {
      console.error(`[gen] ${message}`);
    }
    console.error(
      report.status === 'refused'
        ? '[gen] Nothing was changed.'
        : '[gen] The change was undone.',
    );
    return;
  }
  const isDryRun = report.status === 'ready';
  console.log(`[gen] ${report.title ?? ''}${isDryRun ? ' — dry run' : ''}`);
  for (const file of report.creates) console.log(`  create  ${file}`);
  for (const edit of report.edits) {
    console.log(`  update  ${edit.path} (${edit.change})`);
  }
  const { keys, locales, pending } = report.copy;
  if (keys.length) {
    const shown = keys.length > 6 ? [...keys.slice(0, 6), '…'] : keys;
    console.log(
      `  copy    ${keys.length} texts in ${locales.length} locales (+ pseudo): ${shown.join(', ')}`,
    );
  }
  for (const [locale, waiting] of Object.entries(pending)) {
    console.log(`  translate  ${locale}: ${waiting.join(', ')}`);
  }
  for (const note of report.notes) console.log(`  note    ${note}`);
  for (const step of report.manual) console.log(`  manual  ${step}`);
  if (isDryRun) {
    console.log('[gen] Dry run: nothing was written.');
    return;
  }
  console.log('[gen] Done. Next steps:');
  [
    ...report.manual,
    ...report.next,
    ...(Object.keys(pending).length
      ? [
          'Translate the names listed above in src/i18n/locales (pnpm i18n:release lists what is left).',
        ]
      : []),
    `Check it: ${report.verify.join(' && ')}`,
  ].forEach((step, index) => console.log(`  ${index + 1}. ${step}`));
};

/** @param {string} message @returns {never} */
const usageError = (message) => {
  if (json) {
    print(
      planReport({
        status: 'refused',
        conflicts: [{ code: 'usage', message }],
      }),
    );
  } else {
    console.error(`[gen] ${message}\n\n${usage}`);
  }
  process.exit(2);
};

const readArguments = () => {
  try {
    return parseArgs({
      allowPositionals: true,
      allowNegative: true,
      options: {
        entity: { type: 'string' },
        pattern: { type: 'string' },
        delete: { type: 'boolean' },
        feature: { type: 'string' },
        entry: { type: 'string' },
        group: { type: 'string' },
        path: { type: 'string' },
        steps: { type: 'string' },
        parent: { type: 'string' },
        label: { type: 'string', multiple: true },
        logic: { type: 'boolean' },
        nav: { type: 'boolean' },
        eager: { type: 'boolean' },
        'dry-run': { type: 'boolean', default: false },
        json: { type: 'boolean', default: false },
        help: { type: 'boolean', default: false },
      },
    });
  } catch (error) {
    return usageError(error instanceof Error ? error.message : String(error));
  }
};
const { values, positionals } = readArguments();
if (values.help) {
  console.log(usage);
  process.exit(0);
}
const [kind = '', name, ...extra] = positionals;
if (!Object.hasOwn(planners, kind) || !name || extra.length) {
  usageError(
    kind && !Object.hasOwn(planners, kind)
      ? `Unknown generator "${kind}".`
      : 'Name one thing to generate.',
  );
}

const { recovered, blocked } = recoverInterrupted(root);
if (blocked.length) {
  usageError(
    `An interrupted run left ${WORK_DIR}/ behind, and these files changed since: ${blocked.join(', ')}. Compare them with the originals in ${WORK_DIR}/old, then delete that folder.`,
  );
}
if (recovered && !json) {
  console.log('[gen] Undid an interrupted run first.');
}

const { 'dry-run': dryRun, json: _json, help: _help, ...options } = values;
try {
  const plan = planners[/** @type {keyof typeof planners} */ (kind)]({
    root,
    name,
    options,
  });
  const report = await runPlan(root, plan, { dryRun });
  print(report);
  process.exitCode = { ready: 0, applied: 0, refused: 1, failed: 3 }[
    report.status
  ];
} catch (error) {
  if (!(error instanceof PlanError)) throw error;
  print(planReport({ status: 'refused', conflicts: error.conflicts }));
  process.exitCode = 1;
}
