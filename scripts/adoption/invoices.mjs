// @ts-check
/**
 * The operations product (`pnpm adopt:check --scenario product`): an
 * invoice workspace in a clean adopted copy.
 *
 * 1. The documented generator commands, previewed and then run. The journeys
 *    in scripts/adoption/product/acceptance pass on that output exactly as
 *    it was written: nothing here repairs it first.
 * 2. The product's own code on top (product/{files,copy,overlay.json}): its
 *    fields, business rules, copy and a second feature. Changed files are
 *    checked by hash, so a change to a template shows up here. Then the
 *    same journeys, and everything else a product verifies.
 * 3. The product broken on purpose: its checks must notice.
 *
 * Screenshots of both states go to reports/adoption/product.
 */
import fs from 'node:fs';
import path from 'node:path';

import {
  brand,
  copyFolder,
  customize,
  generate,
  keepReports,
  readVerifyReport,
  runJourneys,
  verifyProduct,
} from './harness.mjs';

/** @typedef {import('./harness.mjs').Context} Context */

/** What a team types (docs/recipes/collections.md). */
export const COMMANDS = [
  ['feature', 'invoices', '--entity', 'Invoice', '--pattern', 'crud'],
  ['view', 'Invoices', '--group', 'user', '--feature', 'invoices', '--nav'],
  [
    ...['view', 'InvoiceDetail', '--group', 'user', '--path', '/invoices/:id'],
    ...['--feature', 'invoices', '--entry', 'detail'],
  ],
];
/** Browsers and addresses the journeys run in. */
const PROJECTS = ['production', 'mobile-webkit', 'production-subpath'];

/** Adds the hand-written journeys. @param {Context} context */
const addJourneys = ({ projectRoot, workspace }) =>
  copyFolder(
    path.join(projectRoot, 'scripts/adoption/product/acceptance'),
    path.join(workspace.dir, 'e2e'),
  );

/** The product's own code, on the generated code. @param {Context} context */
export const customizeInvoices = (context) => {
  addJourneys(context);
  customize(context, 'adoption/product');
};

/**
 * The hand-written journeys on the generator's own output.
 * @param {Context} context
 */
const proveUntouched = (context) => {
  const { name, workspace, report } = context;
  const generated = workspace.commit('feat: invoices');
  addJourneys(context);
  console.log(`[adopt:check] ${name}: the journeys on untouched output …`);
  runJourneys(context, {
    what: 'the untouched output passes the acceptance journeys',
    least: 60,
    projects: PROJECTS,
  });
  const changed = workspace
    .changes()
    .split('\n')
    .filter((line) => line && !/^\?\? e2e\//.test(line));
  report.step(
    `${name}: no generated file was changed for that`,
    changed.length === 0,
    `since ${generated}: ${changed.join(', ')}`,
  );
  keepReports(context, 'screens', 'untouched');
};

/**
 * A product's checks must still catch the product's own mistakes. The mistake
 * and its report are taken out again: `--keep` leaves a product that works.
 * @param {Context} context
 */
const breakProduct = ({ name, workspace, report }) => {
  const mistake = path.join(
    workspace.dir,
    'src/components/Text/broken.test.ts',
  );
  fs.writeFileSync(
    mistake,
    `import { invoiceKeys } from 'features/invoices/queries';
import { expect, it } from 'vitest';

it('knows an invoice', () => {
  expect(invoiceKeys.all).toEqual(['something else']);
});
`,
  );
  const reports = path.join(workspace.dir, 'reports/verify');
  fs.renameSync(reports, `${reports}-before`);
  const result = workspace.run(
    'pnpm',
    ['verify', '--only', 'lint,typecheck,unit'],
    { quiet: true },
  );
  const failed = readVerifyReport(workspace)
    .steps.filter((step) => step.status === 'failed')
    .map((step) => step.id);
  fs.rmSync(mistake);
  fs.rmSync(reports, { recursive: true, force: true });
  fs.renameSync(`${reports}-before`, reports);
  report.step(
    `${name}: a product with a forbidden import and a failing test does not pass`,
    result.status === 1 && failed.includes('lint') && failed.includes('unit'),
    result.output.slice(-3000),
  );
};

/** @param {Context} context */
export const runInvoices = (context) => {
  brand(context.workspace, 'Ledgerly');
  generate(context, COMMANDS);
  proveUntouched(context);
  customizeInvoices(context);
  verifyProduct(context);
  keepReports(context, 'screens', 'customized');
  breakProduct(context);
};
