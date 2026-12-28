// @ts-check
/**
 * The website (`pnpm adopt:check --scenario public`): a cane workshop's
 * site in a clean copy adopted with `--profile public`.
 *
 * 1. As adopted, it opens without an API address, an account or a session
 *    check: its own journeys refuse every request that is not for one of
 *    its files.
 * 2. Two generated pages, then the workshop's own look, words and drawings
 *    on top (website/{files,copy,overlay.json}). There was no picture to
 *    start from: design/website/plan.json records what was decided and what
 *    is captured to be looked at, on a phone, a tablet and wide screens, in
 *    three languages and the pseudo one.
 * 3. Everything a product verifies.
 * 4. A page with data: it needs the address of its API, and must not make
 *    visitors of other pages download the code for it. Taken out again:
 *    `--keep` leaves the website the team made.
 *
 * The captures go to reports/adoption/public.
 */
import fs from 'node:fs';
import path from 'node:path';

import {
  brand,
  customize,
  generate,
  keepReports,
  runJourneys,
  verifyProduct,
} from './harness.mjs';

/** @typedef {import('./harness.mjs').Context} Context */

/** What a team types (docs/recipes/add-route.md). */
export const COMMANDS = [
  [
    ...['view', 'Weaving', '--group', 'public', '--nav'],
    ...['--path', '/how-it-is-woven'],
    ...['--label', 'pt-BR=Como se trança', '--label', 'es-ES=Cómo se teje'],
  ],
  [
    ...['view', 'Ask', '--group', 'public', '--nav'],
    ...[
      '--label',
      'pt-BR=Pedir orçamento',
      '--label',
      'es-ES=Pedir presupuesto',
    ],
  ],
];
const DATA_PAGE = [
  [
    ...['feature', 'chairs', '--entity', 'Chair', '--pattern', 'collection'],
    ...['--label', 'pt-BR=Cadeiras', '--label', 'es-ES=Sillas'],
  ],
  [
    ...['view', 'Chairs', '--group', 'public', '--feature', 'chairs', '--nav'],
    ...['--label', 'pt-BR=Cadeiras', '--label', 'es-ES=Sillas'],
  ],
];

/** @param {Context} context */
const lookAtIt = (context) => {
  const { name, workspace, report } = context;
  const design = (/** @type {string[]} */ ...args) =>
    workspace.run('node', ['scripts/design.mjs', ...args], { quiet: true });
  const ready = design('check', 'website', '--ready');
  report.step(
    `${name}: every question of the brief is answered, and the plan fits the pages`,
    ready.status === 0,
    ready.output,
  );
  const captured = design('capture', 'website', '--label', 'latest');
  report.step(
    `${name}: every capture shows every region, without accessibility violations`,
    captured.status === 0,
    captured.output,
  );
  keepReports(context, 'design/website/latest', 'website');
};

/** @param {Context} context */
const addData = (context) => {
  const { name, workspace, report } = context;
  generate(context, DATA_PAGE);
  /** @param {string} address */
  const build = (address) =>
    workspace.run('pnpm', ['build'], {
      quiet: true,
      env: { VITE_API_BASE_URL: address },
    });
  const inspect = () =>
    workspace.run('node', ['scripts/check-build.mjs'], { quiet: true });

  const without = build('');
  report.step(
    `${name}: with a page that loads data, a build without its API address fails and says why`,
    without.status !== 0 &&
      without.output.includes('VITE_API_BASE_URL is not set, but a page uses'),
    without.output,
  );
  const lazy = [build('/api'), inspect()];
  report.step(
    `${name}: with the address it builds, and only that page downloads the code for data`,
    lazy.every(({ status }) => status === 0),
    lazy.map(({ output }) => output).join('\n'),
  );

  const routes = path.join(workspace.dir, 'src/views/public/index.tsx');
  const source = fs.readFileSync(routes, 'utf8');
  const eager = source
    .replace(
      /path: paths\.chairs,\s*lazy: [\s\S]*?\}\)\),/,
      'path: paths.chairs, Component: Chairs,',
    )
    .replace(/^/, "import { Chairs } from './Chairs';\n");
  fs.writeFileSync(routes, eager);
  const early = [build('/api'), inspect()];
  report.step(
    `${name}: loaded with the start page, that code fails the build check`,
    eager.includes('Component: Chairs,') &&
      early[0]?.status === 0 &&
      early[1]?.status === 1 &&
      early[1].output.includes('downloads code for data or accounts'),
    early.map(({ output }) => output).join('\n'),
  );

  // The copy is a repository of its own, and the website is committed.
  for (const args of [
    ['checkout', '--', '.'],
    ['clean', '--force', '-d'],
  ]) {
    workspace.run('git', args, { quiet: true });
  }
  report.step(
    `${name}: the website is left as the team made it`,
    workspace.changes() === '',
    workspace.changes(),
  );
};

/** @param {Context} context */
export const runWebsite = (context) => {
  runJourneys(context, {
    what: 'as adopted, it works without an API, an account or a session check',
    least: 10,
  });
  brand(context.workspace, 'Trama');
  generate(context, COMMANDS);
  customize(context, 'adoption/website');
  lookAtIt(context);
  verifyProduct(context, { skip: ['audit'] });
  addData(context);
};
