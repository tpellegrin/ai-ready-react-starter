#!/usr/bin/env node
// @ts-check
/**
 * Proves `pnpm adopt` in temporary copies of the starter
 * (`pnpm adopt:check`; the checkout itself is never modified). Starter only:
 * the first adoption removes this check, so a product's `pnpm verify` cannot
 * start it, and it refuses to run in one.
 *
 *   pnpm adopt:check [--scenario <name>]… [--keep]
 *
 * - lifecycle: the command itself on the real starter, without browsers
 *   (scripts/adoption/lifecycle.mjs).
 * - demo, reference, all: one group removed, the other, both; then the
 *   product's own `pnpm verify`.
 * - product: both removed, an invoice workspace from the generators proven
 *   as it was written, then customized and verified again; a deliberately
 *   broken product must fail (scripts/adoption/invoices.mjs).
 * - public: a website without accounts or an API, designed from words
 *   (scripts/adoption/website.mjs); its captures in reports/adoption/public/.
 * - mixed: public pages beside a protected area (scripts/adoption/mixed.mjs).
 * - design: two pages composed from reference images
 *   (scripts/lib/design/proof.mjs); evidence in reports/adoption/design/.
 *
 * --keep leaves the copies, to look at them (`pnpm start`) or into them.
 *
 * Except in `product`, the copies skip the dependency audit (they have the
 * starter's dependencies), and `design` skips what it cannot affect. Those
 * are the public --skip option, and scripts/adoption/harness.mjs checks the
 * report of every run for the steps a product must have.
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  adopt,
  brand,
  DEMO_STEPS,
  verifyProduct,
} from './adoption/harness.mjs';
import { runInvoices } from './adoption/invoices.mjs';
import { runLifecycle } from './adoption/lifecycle.mjs';
import { runMixed } from './adoption/mixed.mjs';
import { runWebsite } from './adoption/website.mjs';
import { runDesignProof } from './lib/design/proof.mjs';
import { readOptions } from './lib/options.mjs';
import { loadProjectOrExit } from './lib/project.mjs';
import { createReport, createWorkspace } from './lib/workspace.mjs';

/** @typedef {import('./adoption/harness.mjs').Context} Context */

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);
if (loadProjectOrExit(projectRoot, 'adopt:check').mode !== 'starter') {
  console.error(
    '[adopt:check] This is a product. The check adopts copies of the starter, so only the starter can run it; run `pnpm verify` here.',
  );
  process.exit(2);
}
const { values } = readOptions('adopt:check', {
  options: {
    scenario: { type: 'string', multiple: true },
    keep: { type: 'boolean', default: false },
  },
});
// Every scenario starts with an adoption, which refuses outdated proof.
const baseline = spawnSync(
  'node',
  ['scripts/adoption-baseline.mjs', '--check'],
  { cwd: projectRoot, stdio: ['ignore', 'ignore', 'inherit'] },
);
if (baseline.status !== 0) process.exit(1);
const report = createReport('adopt:check');

/** @type {Record<string, (context: Context) => void>} */
const SCENARIOS = {
  demo: (context) => {
    adopt(context, { args: ['--remove-demo'], removed: ['demo'] });
    verifyProduct(context, { skip: ['audit'] });
  },
  reference: (context) => {
    adopt(context, { args: ['--remove-reference'], removed: ['reference'] });
    verifyProduct(context, { skip: ['audit'], extraSteps: DEMO_STEPS });
  },
  all: (context) => {
    adopt(context, {
      args: ['--remove-demo', '--remove-reference'],
      removed: ['demo', 'reference'],
    });
    verifyProduct(context, { skip: ['audit'] });
  },
  product: (context) => {
    adopt(context, {
      args: ['--remove-demo', '--remove-reference'],
      removed: ['demo', 'reference'],
    });
    runInvoices(context);
  },
  public: (context) => {
    adopt(context, {
      args: ['--profile', 'public'],
      profile: 'public',
      removed: ['demo', 'reference', 'session', 'welcome'],
    });
    runWebsite(context);
  },
  mixed: (context) => {
    adopt(context, {
      args: ['--profile', 'mixed'],
      profile: 'mixed',
      removed: ['demo', 'welcome'],
    });
    runMixed(context);
  },
  design: (context) => {
    adopt(context, {
      args: ['--remove-demo', '--remove-reference'],
      removed: ['demo', 'reference'],
    });
    brand(context.workspace, 'Ledgerly');
    const { evidence } = runDesignProof(context);
    console.log(`[adopt:check] design: evidence copied to ${evidence}`);
    verifyProduct(context, {
      skip: ['audit', 'storybook', 'storybook-build', 'generator'],
    });
  },
};

const known = ['lifecycle', ...Object.keys(SCENARIOS)];
const selected = values.scenario?.length ? values.scenario : known;
for (const name of selected) {
  const scenario = SCENARIOS[name];
  if (name === 'lifecycle') {
    console.log('\n[adopt:check] Scenario "lifecycle"');
    runLifecycle({ projectRoot, report, keep: values.keep });
    continue;
  }
  if (!scenario) {
    report.step(`unknown scenario "${name}" (use ${known.join(', ')})`, false);
    continue;
  }
  const workspace = createWorkspace(projectRoot, `starter-adopt-${name}-`, {
    git: true,
  });
  console.log(`\n[adopt:check] Scenario "${name}" in ${workspace.dir}`);
  try {
    scenario({ name, projectRoot, workspace, report });
  } catch (error) {
    // Reported with the failures before it, which usually explain it.
    const { stack } = /** @type {Error} */ (error);
    report.step(`${name}: the scenario ran to its end`, false, stack);
  } finally {
    if (values.keep)
      console.log(
        `[adopt:check] Kept ${workspace.dir}. To open it: pnpm start, there.`,
      );
    else workspace.cleanup();
  }
}
report.finish();
