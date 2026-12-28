#!/usr/bin/env node
// @ts-check
/**
 * Verifies `pnpm gen` end to end in a temporary copy of the project
 * (`pnpm gen:check`; the checkout itself is never modified):
 *
 * 1. Refusals: unsafe names and paths, collisions (folders, components,
 *    addresses, `paths` keys, mock handlers, translations), missing markers
 *    and options that do not apply are refused with the right code, in dry
 *    runs and real runs alike, without writing anything.
 * 2. Every generator and pattern runs. The dry run names exactly the files
 *    the real run then changes, and running twice is refused.
 * 3. Registrations land in the existing registries (paths, routes,
 *    navigation, mock handlers); list and record pages link each other; new
 *    copy leaves every existing translation as it was, and what still needs
 *    a translator is recorded.
 * 4. Everything generated, unedited, passes the same gates as hand-written
 *    code: typecheck, lint (type-aware, boundaries, component rules),
 *    Stylelint, Prettier, i18n checks, the flow contract and its own tests.
 * 5. Every generator command `pnpm catalog --task` recommends works as
 *    printed, in that order (with other names where the product has already
 *    used these).
 *
 * What is expected is written here, not derived from the templates. It
 * depends on no removable example code, so it passes in adopted projects
 * too: a product without signed-in or guest pages gets those pages in its
 * public ones, and names are given in the languages it has. Stories of
 * generated shared components are type-checked and linted here; the
 * Storybook run (browsers) belongs to `pnpm verify`, and browser journeys of
 * generated pages to `pnpm adopt:check --scenario product`.
 *
 * Pass --keep to leave the copy on disk for inspection.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { CAPABILITIES } from './catalog/capabilities.mjs';
import { describeCapability, missingHere } from './lib/capabilities.mjs';
import { GROUPS } from './generators/shared.mjs';
import { listProjectFiles, parseJson } from './lib/files.mjs';
import { flattenMessages } from './lib/i18n.mjs';
import { createReport, createWorkspace, inPool } from './lib/workspace.mjs';

/** @typedef {import('./lib/generator.mjs').PlanReport} PlanReport */

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);
const keep = process.argv.includes('--keep');
const workspace = createWorkspace(projectRoot, 'starter-gen-check-');
const report = createReport('gen:check');
console.log(`[gen:check] Workspace: ${workspace.dir}\n`);

const abs = (/** @type {string} */ file) => path.join(workspace.dir, file);
const read = (/** @type {string} */ file) => fs.readFileSync(abs(file), 'utf8');
const write = (/** @type {string} */ file, /** @type {string} */ text) => {
  fs.mkdirSync(path.dirname(abs(file)), { recursive: true });
  fs.writeFileSync(abs(file), text);
};
/** @typedef {keyof typeof GROUPS} Group */
const has = (/** @type {Group} */ group) =>
  fs.existsSync(abs(`src/views/${group}/index.tsx`));
/** Where this product puts pages of a group. @param {Group} group */
const zoneOf = (group) => (has(group) ? group : 'public');
const inZones = (/** @type {string} */ command) =>
  command.replace(
    /--group (user|guest)/,
    (_, /** @type {Group} */ group) => `--group ${zoneOf(group)}`,
  );
/** Names only for the languages this product has. */
const inLanguages = (/** @type {string} */ command) =>
  command.replace(
    / --label ([\w-]+)=\S+/g,
    (label, /** @type {string} */ locale) =>
      fs.existsSync(abs(`src/i18n/locales/${locale}.json`)) ? label : '',
  );
/** @param {string[]} args @returns {Promise<{ status: number, output: string, plan: PlanReport | null }>} */
const gen = async (args) => {
  const { status, output } = await workspace.start('node', [
    'scripts/gen.mjs',
    ...args,
    '--json',
  ]);
  try {
    return {
      status,
      output,
      plan: /** @type {PlanReport} */ (parseJson(output)),
    };
  } catch {
    return { status, output, plan: null };
  }
};
/** Every file's content by path. */
const contents = () =>
  new Map(
    listProjectFiles(workspace.dir).map((file) => [
      file,
      createHash('sha256')
        .update(fs.readFileSync(abs(file)))
        .digest('hex'),
    ]),
  );

/**
 * Generations, in dependency order. The three patterns each get their
 * pages, in every route group between them.
 * @type {Array<[string, string]>}
 */
const GENERATED = /** @type {Array<[string, string]>} */ ([
  ['small feature', 'feature sample-items'],
  ['shared component', 'component SampleBadge'],
  [
    'feature component with logic',
    'component SampleItemSummary --feature sample-items --logic',
  ],
  [
    'user page with the feature and a nav link',
    'view SampleItems --group user --feature sample-items --nav',
  ],
  ['guest page (eager route)', 'view SampleGuest --group guest --eager'],
  ['public page with a nav link', 'view SamplePublic --group public --nav'],
  ['flow', 'flow sample-setup --group user --steps start,details,finish'],
  ['CRUD feature', 'feature sample-orders --entity SampleOrder --pattern crud'],
  [
    'CRUD list page',
    'view SampleOrders --group user --feature sample-orders --nav',
  ],
  [
    'CRUD record page',
    'view SampleOrderDetail --group user --path /sample-orders/:id --feature sample-orders --entry detail',
  ],
  [
    'feature without deletion',
    'feature sample-people --entity SamplePerson --pattern crud --no-delete',
  ],
  [
    'list page without deletion',
    'view SamplePeople --group user --feature sample-people',
  ],
  [
    'record page at the default address',
    'view SamplePersonDetail --group user --feature sample-people --entry detail',
  ],
  [
    'file upload, named in two languages',
    'feature sample-papers --entity SamplePaper --pattern upload --label pt-BR=Documentos --label es-ES=Documentos',
  ],
  [
    'file upload for one record',
    'feature sample-scans --entity SampleScan --pattern upload --parent sample-orders',
  ],
  [
    'read-only collection, named in two languages',
    'feature sample-books --entity SampleBook --pattern collection --label pt-BR=Livros --label es-ES=Libros',
  ],
  [
    'public list page',
    'view SampleBooks --group public --feature sample-books --label pt-BR=Livros --label es-ES=Libros',
  ],
  [
    'public record page',
    'view SampleBookDetail --group public --feature sample-books --entry detail',
  ],
]).map(([label, command]) => [label, inLanguages(inZones(command))]);

/** Placeholders for the "already exists" cases, removed before generating. */
const PLACEHOLDERS = {
  'src/features/gen-check-existing/index.ts': 'export {};\n',
  'src/components/GenCheckExisting/index.tsx':
    'export const GenCheckExisting = () => null;\n',
};
/**
 * Placeholder copy in every locale for the translation-conflict cases (the
 * flow "gen-check" writes genCheck.<step>.title/body), restored before
 * generating.
 */
const PLACEHOLDER_COPY = {
  genCheck: {
    existingText: 'A text that must not become a group',
    existingGroup: { title: { short: 'A group that must not become a text' } },
    existingStep: { title: 'A text that must not be replaced' },
  },
};
const LOCALES = 'src/i18n/locales';
const localeFiles = fs
  .readdirSync(abs(LOCALES))
  .filter((file) => file.endsWith('.json') && file !== 'pseudo.json')
  .map((file) => `${LOCALES}/${file}`);
/** @param {string} file */
const readLocale = (file) =>
  /** @type {Record<string, unknown>} */ (parseJson(read(file)));

/**
 * Expected refusals: [command, why, conflict code]. `usage` exits 2 when
 * the command line itself is wrong, everything else 1.
 * @type {Array<[string, string, string]>}
 */
const REFUSALS = [
  ['feature gen-check-existing', 'an existing feature', 'exists'],
  ['feature ../outside', 'path traversal', 'name'],
  ['feature src/features/x', 'a nested path', 'name'],
  ['feature Bad_Name', 'an invalid feature name', 'name'],
  ['feature mocks', 'a reserved name', 'name'],
  ['feature sample-items --entity lowercase', 'an invalid entity', 'usage'],
  [
    'feature sample-items --group user',
    'an option the generator does not take',
    'usage',
  ],
  ['feature sample-items --pattern table', 'an unknown pattern', 'usage'],
  [
    'feature sample-items --pattern collection --no-delete',
    '--no-delete without writes',
    'usage',
  ],
  [
    'feature sample-items --parent invoices',
    '--parent without an upload',
    'usage',
  ],
  [
    'feature sample-items --pattern upload --parent /invoices/:id',
    'an address for --parent',
    'usage',
  ],
  ['feature sample-items --label xx=Itens', 'an unknown locale', 'usage'],
  ['component GenCheckExisting', 'a duplicate shared component', 'exists'],
  ['component lowercase', 'an invalid component name', 'name'],
  [
    'component SampleCard --feature missing-feature',
    'a missing feature',
    'feature',
  ],
  ['view SamplePage', 'a page without a route group', 'usage'],
  ['view SamplePage --group onboarding', 'the onboarding group', 'usage'],
  ['view SamplePage --group user --path no-slash', 'an invalid path', 'path'],
  ['view SamplePage --group user --path /Sample', 'an uppercase path', 'path'],
  ['view SamplePage --group user --path /flow/x', 'a page in /flow/', 'path'],
  [
    'view SamplePage --group user --path /:slug',
    'a path that would match every page',
    'path',
  ],
  [
    'view SamplePage --group user --path /x/:id/:id',
    'a repeated parameter',
    'path',
  ],
  ['view Flow --group user', 'a page that would replace paths.flow', 'path'],
  [
    'view GenCheckExisting --group user',
    'a page named like a component',
    'export',
  ],
  ...(has('guest')
    ? /** @type {Array<[string, string, string]>} */ ([
        ['view SamplePage --group guest --nav', 'a guest nav link', 'usage'],
      ])
    : /** @type {Array<[string, string, string]>} */ ([
        [
          'view SamplePage --group=guest', // "=": inZones leaves it alone
          'a group of pages this product does not have',
          'usage',
        ],
      ])),
  ['view SamplePage --group admin', 'an unknown route group', 'usage'],
  [
    'view SamplePage --group user --path /sample/:id --nav',
    'a nav link without a fixed address',
    'usage',
  ],
  [
    'view SamplePage --group user --entry detail',
    '--entry without a feature',
    'usage',
  ],
  [
    'view SamplePage --group user --feature gen-check-existing',
    'a feature without a list',
    'export',
  ],
  [
    'view SamplePage --group user --feature gen-check-existing --entry detail',
    'a feature without a record',
    'export',
  ],
  [
    'flow sample-flow --group user --steps only',
    'a flow with one step',
    'usage',
  ],
  ['flow sampleFlow --group user --steps a,b', 'a camelCase flow id', 'name'],
  ['flow sample-flow --group user --steps a,a', 'duplicate steps', 'name'],
  [
    'flow sample-flow --group user --steps a-1,a1',
    'steps that normalize to the same key, component and folder',
    'name',
  ],
  [
    'flow gen-check --group user --steps existing-text,b',
    'copy that would turn an existing text into a group',
    'copy',
  ],
  [
    'flow gen-check --group user --steps existing-group,b',
    'copy that would turn an existing group into a text',
    'copy',
  ],
  [
    'flow gen-check --group user --steps existing-step,b',
    'copy that would replace an existing text',
    'copy',
  ],
  ['widget sample', 'an unknown generator', 'usage'],
  ['feature sample-items --colour red', 'an unknown option', 'usage'],
];
/** Refused once the samples exist. @type {Array<[string, string, string]>} */
const REPEATS = [
  ['feature sample-items', 'the generated feature', 'exists'],
  [
    'feature sample-order-lines --entity SampleOrder',
    'an entity whose mock handlers exist',
    'handler',
  ],
  ['view OtherItems --group user --path /sample-items', 'a taken path', 'path'],
  [
    'view OtherOrder --group guest --path /sample-orders/:orderId',
    'a taken path whose parameter has another name',
    'path',
  ],
  ['view SamplePublic --group user --path /other', 'a taken key', 'path'],
  ...(has('user')
    ? /** @type {Array<[string, string, string]>} */ ([
        [
          'view OtherBook --group user --path /sample-books/new',
          'an address that a public page would answer, too',
          'path',
        ],
        [
          'view SampleOrderPage --group guest --feature sample-orders --entry detail',
          'a record page without a list page to return to',
          'feature',
        ],
      ])
    : []),
  [
    'view SampleOrderRecord --group user --path /other/:id --feature sample-orders --entry detail',
    'a page named like the component it shows',
    'export',
  ],
  ['flow sample-setup --group user --steps a,b', 'an existing flow', 'path'],
];

/**
 * Refusals write nothing, so they can run side by side; one comparison at
 * the end covers them all.
 * @param {Array<[string, string, string]>} cases
 */
const refuses = async (cases) => {
  const before = contents();
  const runs = cases.flatMap(([command, why, code]) =>
    [' --dry-run', ''].map((mode) => ({ command, why, code, mode })),
  );
  const results = await inPool(runs, 6, ({ command, mode }) =>
    gen(inZones(`${command}${mode}`).split(' ').filter(Boolean)),
  );
  runs.forEach(({ command, why, code, mode }, index) => {
    const { status, output, plan } = results[index] ?? {
      status: 0,
      output: '',
      plan: null,
    };
    report.step(
      `refuses ${why} (${command}${mode})`,
      plan?.status === 'refused' &&
        plan.conflicts.some((conflict) => conflict.code === code) &&
        (status === 1 || (status === 2 && code === 'usage')),
      `exit ${status}, expected code "${code}": ${output}`,
    );
  });
  const after = contents();
  report.step(
    `${runs.length} refusals wrote nothing`,
    JSON.stringify([...after]) === JSON.stringify([...before]),
  );
};

try {
  const originalLocales = new Map(
    localeFiles.map((file) => [file, read(file)]),
  );
  for (const [file, text] of Object.entries(PLACEHOLDERS)) write(file, text);
  for (const file of localeFiles) {
    write(
      file,
      `${JSON.stringify({ ...readLocale(file), ...PLACEHOLDER_COPY }, null, 2)}\n`,
    );
  }
  await refuses(REFUSALS);

  // The gates below run on the real project, without the placeholders.
  for (const file of Object.keys(PLACEHOLDERS)) {
    fs.rmSync(path.dirname(abs(file)), { recursive: true, force: true });
  }
  for (const [file, text] of originalLocales) write(file, text);
  const copyBefore = new Map(
    localeFiles.map((file) => [file, flattenMessages(readLocale(file))]),
  );

  // What the catalog recommends, as printed. Each answer starts from the
  // project as it is, so its commands may use the same names.
  const pristine = new Map(
    listProjectFiles(workspace.dir).map((file) => [
      file,
      fs.readFileSync(abs(file)),
    ]),
  );
  const restore = () => {
    for (const file of listProjectFiles(workspace.dir)) {
      if (pristine.has(file)) continue;
      fs.rmSync(abs(file));
      // An empty folder would count as an existing feature or page.
      for (
        let dir = path.dirname(abs(file));
        fs.readdirSync(dir).length === 0;
        dir = path.dirname(dir)
      ) {
        fs.rmdirSync(dir);
      }
    }
    for (const [file, content] of pristine) {
      if (!fs.readFileSync(abs(file)).equals(content))
        fs.writeFileSync(abs(file), content);
    }
  };
  /** The same command for a name no product has. @param {string} command */
  const withFreeNames = (command) =>
    command
      .replace(/ (feature|flow|--feature|--parent) (?=[a-z])/g, ' $1 sample-')
      .replace(/ (view|component|--entity) (?=[A-Z])/g, ' $1 Sample')
      .replace(/ --path '?\/(?=[a-z])/g, '$&sample-');
  /** Runs commands in order, then puts everything back. @param {string[]} commands */
  const failuresOf = async (commands) => {
    /** @type {Array<{ command: string, output: string, isTaken: boolean }>} */
    const failures = [];
    for (const command of commands) {
      const args = [...command.matchAll(/'([^']*)'|(\S+)/g)]
        .map(([, quoted, plain]) => quoted ?? plain ?? '')
        .slice(2);
      const { status, output, plan } = await gen(args);
      if (status === 0) continue;
      const isTaken = !!plan?.conflicts.some(({ code }) => code === 'exists');
      failures.push({ command, output, isTaken });
    }
    restore();
    return failures;
  };
  for (const capability of CAPABILITIES) {
    if (missingHere(workspace.dir, capability).length) continue;
    const commands = describeCapability(
      workspace.dir,
      capability,
    ).commands.filter((command) => command.startsWith('pnpm gen '));
    if (!commands.length) continue;
    const asPrinted = await failuresOf(commands);
    const failures = asPrinted.some(({ isTaken }) => isTaken)
      ? await failuresOf(commands.map(withFreeNames))
      : asPrinted;
    report.step(
      `the catalog's commands for "${capability.id}" work (${commands.length})`,
      failures.length === 0,
      failures.map(({ command, output }) => `${command}\n${output}`).join('\n'),
    );
  }

  /** Everything the commands below report as created or edited. @type {string[]} */
  const created = [];
  /** @type {Set<string>} */
  const edited = new Set();
  for (const [label, command] of GENERATED) {
    const args = command.split(' ');
    const before = contents();
    const preview = await gen([...args, '--dry-run']);
    report.step(
      `dry run of the ${label} exits 0 and writes nothing`,
      preview.status === 0 &&
        preview.plan?.status === 'ready' &&
        JSON.stringify([...contents()]) === JSON.stringify([...before]),
      preview.output,
    );
    const result = await gen(args);
    const after = contents();
    const changed = [...after]
      .filter(([file, hash]) => before.get(file) !== hash)
      .map(([file]) => file)
      .sort();
    const { creates = [], edits = [], copy } = result.plan ?? {};
    created.push(...creates);
    for (const edit of edits) edited.add(edit.path);
    const announced = [
      ...new Set([
        ...creates,
        ...edits.map((edit) => edit.path),
        ...(copy?.locales.length
          ? [...copy.locales, 'pseudo'].map((l) => `${LOCALES}/${l}.json`)
          : []),
        ...(Object.keys(copy?.pending ?? {}).length
          ? ['src/i18n/pending.json']
          : []),
      ]),
    ].sort();
    report.step(
      `generates the ${label}: exactly what the dry run announced`,
      result.status === 0 &&
        result.plan?.status === 'applied' &&
        JSON.stringify({ ...result.plan, status: 'ready' }) ===
          JSON.stringify(preview.plan) &&
        changed.join() === announced.join() &&
        before.size + creates.length <= after.size,
      `${result.output}\nchanged: ${changed.join(', ')}`,
    );
  }
  await refuses(REPEATS);

  const paths = read('src/globals/paths.ts');
  const routesOf = (/** @type {Group} */ group) =>
    read(`src/views/${zoneOf(group)}/index.tsx`);
  const userRoutes = routesOf('user');
  const guestRoutes = routesOf('guest');
  const publicRoutes = routesOf('public');
  const handlers = read('src/mocks/handlers.ts');
  const featureIndex = read('src/features/sample-items/index.ts');
  /** @type {Array<[string, boolean]>} */
  const registrations = [
    [
      'paths.sampleItems and paths.samplePublic',
      /sampleItems: '\/sample-items'/.test(paths) &&
        /samplePublic: '\/sample-public'/.test(paths),
    ],
    [
      "paths.flow['sample-setup'] with its steps in order",
      /'sample-setup': \{\s*start: '\/flow\/sample-setup\/start',\s*details: '\/flow\/sample-setup\/details',\s*finish: '\/flow\/sample-setup\/finish',/.test(
        paths,
      ),
    ],
    [
      'record addresses, given and derived from the list',
      paths.includes("sampleOrderDetail: '/sample-orders/:id'") &&
        paths.includes("samplePersonDetail: '/sample-people/:id'"),
    ],
    [
      'lazy user routes',
      /path: paths\.sampleItems,\s*lazy: \(\) =>/.test(userRoutes) &&
        /path: paths\.sampleOrderDetail,\s*lazy: \(\) =>/.test(userRoutes),
    ],
    [
      'an eager guest route',
      guestRoutes.includes(
        '{ path: paths.sampleGuest, Component: SampleGuest }',
      ),
    ],
    [
      'lazy public routes and the public navigation link',
      /path: paths\.samplePublic,\s*lazy: \(\) =>/.test(publicRoutes) &&
        /path: paths\.sampleBookDetail,\s*lazy: \(\) =>/.test(publicRoutes) &&
        read('src/views/public/common/PublicPageLayout/index.tsx').includes(
          'paths.samplePublic',
        ),
    ],
    [
      'the flow routes',
      userRoutes.includes("path: paths.flow['sample-setup'].finish"),
    ],
    [
      'the navigation link',
      read(GROUPS[has('user') ? 'user' : 'public'].nav).includes(
        'paths.sampleOrders',
      ),
    ],
    [
      'the mock handlers, and the reset of stores that change',
      handlers.includes('...sampleItemHandlers,') &&
        handlers.includes('...sampleOrderHandlers,') &&
        handlers.includes('sampleOrderDb.reset();'),
    ],
    [
      'links between the list and the record page',
      read(`src/views/${zoneOf('user')}/SampleOrders/index.tsx`).includes(
        'recordHref={(id) => buildPath(paths.sampleOrderDetail, { id })}',
      ) &&
        read(
          `src/views/${zoneOf('user')}/SampleOrderDetail/index.tsx`,
        ).includes('to: paths.sampleOrders,'),
    ],
    [
      'no trace of deletion with --no-delete',
      !listProjectFiles(workspace.dir)
        .filter((file) => file.startsWith('src/features/sample-people/'))
        .some((file) => /delete/i.test(read(file))),
    ],
    [
      'no trace of writing in a read-only collection',
      !listProjectFiles(workspace.dir)
        .filter((file) => file.startsWith('src/features/sample-books/'))
        .some((file) => /useConfirmedWrite|useForm|POST|PUT/.test(read(file))),
    ],
    [
      "the feature component in the feature's public API",
      featureIndex.includes(
        "export { SampleItemSummary } from './components/SampleItemSummary';",
      ),
    ],
    [
      'no logic.ts for a presentational component',
      !fs.existsSync(abs('src/components/SampleBadge/logic.ts')),
    ],
  ];
  for (const [what, ok] of registrations) report.step(`registers ${what}`, ok);

  // The pages' copy joins existing groups (user, user.nav): a compatible
  // merge adds keys and leaves every existing translation as it was.
  for (const file of localeFiles) {
    const after = flattenMessages(readLocale(file));
    const changed = [...(copyBefore.get(file) ?? [])]
      .filter(([key, value]) => after.get(key) !== value)
      .map(([key]) => key);
    const added = [
      `${zoneOf('user')}.sampleItems.title`,
      `${zoneOf('user')}.nav.sampleItems`,
      'sampleSetup.details.body',
      'sampleOrders.confirmDelete.title',
    ].filter((key) => typeof after.get(key) === 'string');
    report.step(
      `merges new copy into ${file} without changing existing translations`,
      changed.length === 0 && added.length === 4,
      `changed: ${changed.join(', ') || 'none'}; added: ${added.join(', ')}`,
    );
  }
  const portuguese = `${LOCALES}/pt-BR.json`;
  if (localeFiles.includes(portuguese)) {
    const messages = flattenMessages(readLocale(portuguese));
    const pending = /** @type {Record<string, Record<string, string>>} */ (
      parseJson(read('src/i18n/pending.json'))
    )['pt-BR'];
    report.step(
      'translates what templates can, and records only names as pending',
      messages.get('sampleOrders.confirmDelete.title') ===
        'Excluir este registro?' &&
        messages.get('sampleBooks.title') === 'Livros' &&
        pending?.['sampleOrders.title'] === 'Sample orders' &&
        Object.keys(pending ?? {}).every((key) =>
          /\.title$|\.list\.label$|^(user|public)\.nav\./.test(key),
        ) &&
        !Object.keys(pending ?? {}).some((key) => key.includes('sampleBooks')),
      JSON.stringify(pending),
    );
    const release = workspace.run(
      'node',
      ['scripts/i18n-check.mjs', '--release'],
      {
        quiet: true,
      },
    );
    report.step(
      'i18n:release refuses to ship them untranslated',
      release.status === 1 &&
        release.output.includes('pt-BR › sampleOrders.title'),
      release.output,
    );
  }

  // A registry without its marker: refused before anything is written.
  const marker = `// starter:gen ${zoneOf('user')}-paths`;
  write('src/globals/paths.ts', paths.replace(marker, '// (removed)'));
  await refuses([
    ['view SampleLater --group user', 'a missing marker', 'marker'],
  ]);
  write('src/globals/paths.ts', paths);

  // One folder per feature, component, page and flow.
  const generated = [
    ...new Set(
      created.map((file) =>
        file
          .split('/')
          .slice(0, file.startsWith('src/views/') ? 4 : 3)
          .join('/'),
      ),
    ),
  ];
  const testFiles = created.filter((file) => /\.test\.tsx?$/.test(file));
  /** @type {Array<[string, string, string[]]>} */
  const gates = [
    ['typecheck', 'tsc', ['-b']],
    ['lint', 'eslint', [...generated, ...edited, '--max-warnings=0']],
    [
      'the flow contract and its own tests',
      'vitest',
      [
        'run',
        '--project',
        'unit',
        ...generated,
        'src/containers/routing/flowContract.test.ts',
      ],
    ],
    [
      'stylelint',
      'stylelint',
      [...generated.map((dir) => `${dir}/**/*.{ts,tsx}`), '--max-warnings=0'],
    ],
    [
      'format',
      'prettier',
      ['--check', ...generated, ...edited, 'src/i18n/locales'],
    ],
    ['i18n keys and placeholders', 'node', ['scripts/i18n-check.mjs']],
    ['pseudo-locale', 'node', ['scripts/i18n-pseudo.mjs', '--check']],
  ];
  // Independent of each other: a few at a time, to keep memory in check. The
  // tests have waiting times in them, so they get the machine to themselves.
  const tests = gates.filter(([, command]) => command === 'vitest');
  const others = gates.filter(([, command]) => command !== 'vitest');
  const start = (/** @type {[string, string, string[]]} */ [, command, args]) =>
    workspace.start(command, args);
  const results = [
    ...(await inPool(others, 3, start)),
    ...(await inPool(tests, 1, start)),
  ];
  [...others, ...tests].forEach(([label, command], index) => {
    const result = results[index];
    report.step(
      `generated code passes ${label}`,
      result?.status === 0,
      result?.output.slice(-4000),
    );
    if (command !== 'vitest') return;
    const ran = Number(
      /Test Files .*\((\d+)\)/.exec(result?.output ?? '')?.[1],
    );
    report.step(
      `every generated test ran (${testFiles.length} files)`,
      ran === testFiles.length + 1,
      `${ran} test files ran, expected ${testFiles.length} and the flow contract`,
    );
  });
} finally {
  if (keep) console.log(`\n[gen:check] Kept ${workspace.dir}`);
  else workspace.cleanup();
}
report.finish();
