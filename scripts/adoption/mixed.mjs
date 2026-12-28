// @ts-check
/**
 * Public pages beside a protected area (`pnpm adopt:check --scenario
 * mixed`): a help page for everyone and the invoices of whoever is signed
 * in, both straight from the generators, in a clean copy adopted with
 * `--profile mixed`.
 *
 * The journeys in mixed/acceptance are about the border between the two: a
 * slow or failing session check, a direct visit to a private page, one
 * person after another in the same browser. Then everything a product
 * verifies, and the reference feature removed later.
 */
import path from 'node:path';

import {
  adopt,
  copyFolder,
  generate,
  runJourneys,
  verifyProduct,
} from './harness.mjs';
import { COMMANDS as INVOICES } from './invoices.mjs';

/** @typedef {import('./harness.mjs').Context} Context */

/** @param {Context} context */
export const runMixed = (context) => {
  const { name, projectRoot, workspace, report } = context;
  generate(context, [
    ...INVOICES,
    [
      ...['view', 'Help', '--group', 'public', '--nav'],
      ...['--label', 'pt-BR=Ajuda', '--label', 'es-ES=Ayuda'],
    ],
  ]);
  workspace.commit('feat: help and invoices');
  const acceptance = path.join(projectRoot, 'scripts/adoption');
  const e2e = path.join(workspace.dir, 'e2e');
  // The invoices API is the same; its own journeys belong to `product`.
  for (const file of ['invoices.backend.ts', 'invoices.domain.ts']) {
    copyFolder(
      path.join(acceptance, 'product/acceptance/production', file),
      path.join(e2e, 'production', file),
    );
  }
  copyFolder(path.join(acceptance, 'mixed/acceptance'), e2e);
  runJourneys(context, {
    what: 'the untouched output keeps public and private apart',
    least: 10,
    files: ['mixed.spec', 'public-pages.spec'],
    projects: ['production', 'mobile-webkit'],
  });
  workspace.commit('test: the border between public and private');
  verifyProduct(context, { skip: ['audit'] });

  adopt(
    { ...context, name: `${name}, later` },
    {
      args: ['--remove-reference'],
      profile: 'mixed',
      removed: ['demo', 'welcome', 'reference'],
    },
  );
  const { status, output } = workspace.run(
    'pnpm',
    ['verify', '--only', 'format,lint,typecheck,i18n,docs,unit'],
    { quiet: true },
  );
  report.step(
    `${name}: it still passes after the reference feature is removed`,
    status === 0,
    output.slice(-4000),
  );
};
