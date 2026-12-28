import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  addImport,
  copyConflicts,
  copyFromTemplate,
  duplicateDestinations,
  fromTemplate,
  runPlan,
} from './generator.mjs';

/** @typedef {import('./generator.mjs').Plan} Plan */

const existing = {
  errors: { startup: 'The application could not start.' },
  user: { nav: { dashboard: 'Dashboard' } },
};

describe('copyConflicts', () => {
  it('reports a text that would become a group', () => {
    expect(
      copyConflicts(existing, {
        errors: { startup: { title: 'Startup', body: 'Step' } },
      }),
    ).toEqual([
      '"errors.startup" is a text; the plan would turn it into a group (errors.startup.title, errors.startup.body)',
    ]);
  });

  it('reports a group that would become a text', () => {
    expect(copyConflicts(existing, { user: { nav: 'Navigation' } })).toEqual([
      '"user.nav" is a group (user.nav.dashboard); the plan would replace it with a text',
    ]);
  });

  it('reports a text the plan would replace', () => {
    expect(
      copyConflicts(existing, { user: { nav: { dashboard: 'Home' } } }),
    ).toEqual([
      '"user.nav.dashboard" already exists; the plan would replace its text',
    ]);
  });

  it('accepts new keys merged into existing groups, at any depth', () => {
    expect(
      copyConflicts(existing, {
        errors: { review: { title: 'Review', body: 'Step' } },
        user: { nav: { reports: 'Reports' }, reports: { title: 'Reports' } },
        reports: { title: 'Reports' },
      }),
    ).toEqual([]);
  });
});

describe('duplicateDestinations', () => {
  const creates = (/** @type {string[]} */ paths) =>
    paths.map((file) => ({ path: file, content: '' }));

  it('finds paths that are the same once normalized or apart from case', () => {
    expect(
      duplicateDestinations(
        creates([
          'src/views/user/ReviewCheck/A1/index.tsx',
          'src/views/user/ReviewCheck/a1/index.tsx',
          'src/views/user/ReviewCheck/./Review.test.tsx',
          'src/views/user/ReviewCheck/Review.test.tsx',
          'src/views/user/ReviewCheck/B1/index.tsx',
        ]),
      ),
    ).toEqual([
      [
        'src/views/user/ReviewCheck/A1/index.tsx',
        'src/views/user/ReviewCheck/a1/index.tsx',
      ],
      [
        'src/views/user/ReviewCheck/./Review.test.tsx',
        'src/views/user/ReviewCheck/Review.test.tsx',
      ],
    ]);
  });

  it('accepts distinct paths', () => {
    expect(
      duplicateDestinations(
        creates(['src/a/A1/index.tsx', 'src/a/A2/index.tsx']),
      ),
    ).toEqual([]);
  });
});

describe('addImport', () => {
  it('adds to the statement that imports from the module', () => {
    expect(
      addImport("import { a } from 'x';\nimport { b } from 'y';\n", {
        name: 'c',
        from: 'x',
      }),
    ).toBe("import { a, c } from 'x';\nimport { b } from 'y';\n");
  });

  it('adds a statement after the last import, and nothing twice', () => {
    const once = addImport("import { a } from 'x';\n\nuse(a);\n", {
      name: 'c',
      from: 'z',
    });
    expect(once).toBe(
      "import { a } from 'x';\nimport { c } from 'z';\n\nuse(a);\n",
    );
    expect(addImport(once, { name: 'c', from: 'z' })).toBe(once);
  });

  it('keeps project modules before relative ones', () => {
    expect(
      addImport("import { a } from 'x';\n\nimport { b } from './b';\n", {
        name: 'c',
        from: 'z',
      }),
    ).toBe(
      "import { a } from 'x';\nimport { c } from 'z';\n\nimport { b } from './b';\n",
    );
  });

  it('leaves type-only imports alone', () => {
    expect(
      addImport("import type { T } from 'x';\n", { name: 'c', from: 'x' }),
    ).toBe("import type { T } from 'x';\nimport { c } from 'x';\n");
  });
});

/** @param {(root: string) => void} run */
const inTemporaryFolder = (run) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'generator-test-'));
  try {
    run(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};
/** @param {string} root @param {string} file @param {string} content */
const writeIn = (root, file, content) => {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  fs.writeFileSync(path.join(root, file), content);
};

describe('templates', () => {
  it('keep the parts asked for and skip files that are empty without them', () => {
    inTemporaryFolder((dir) => {
      writeIn(
        dir,
        '__Name__/index.ts',
        'a\n// gen:write-start\n__Name__\n// gen:write-end\n',
      );
      writeIn(dir, 'form.ts', '// gen:write-start\nform\n// gen:write-end\n');
      writeIn(dir, 'messages/en-US.json', '{}');
      const tokens = { __Name__: 'Note' };
      expect(fromTemplate(dir, 'src', tokens)).toEqual([
        { path: 'src/Note/index.ts', content: 'a\n' },
      ]);
      expect(fromTemplate(dir, 'src', tokens, { parts: ['write'] })).toEqual([
        { path: 'src/Note/index.ts', content: 'a\nNote\n' },
        { path: 'src/form.ts', content: 'form\n' },
      ]);
    });
  });

  it('translate what they can and say which names are still English', () => {
    inTemporaryFolder((dir) => {
      writeIn(
        dir,
        'messages/en-US.json',
        '{"title":"__Title__","save?write":"Save"}',
      );
      writeIn(
        dir,
        'messages/pt-BR.json',
        '{"title":"__Title__","save?write":"Salvar"}',
      );
      const tokens = { __Title__: 'Invoices', __key__: 'invoices' };
      const options = { nouns: ['__Title__'], at: '__key__' };
      expect(copyFromTemplate(dir, tokens, options)).toEqual({
        'en-US': { messages: { invoices: { title: 'Invoices' } }, pending: [] },
        'pt-BR': {
          messages: { invoices: { title: 'Invoices' } },
          pending: ['invoices.title'],
        },
      });
      expect(
        copyFromTemplate(dir, tokens, {
          ...options,
          labels: { 'pt-BR': 'Faturas' },
          parts: ['write'],
        })['pt-BR'],
      ).toEqual({
        messages: { invoices: { title: 'Faturas', save: 'Salvar' } },
        pending: [],
      });
      // A language the product added: only what a label names is translated.
      expect(
        copyFromTemplate(dir, tokens, {
          ...options,
          labels: { 'fr-FR': 'Factures' },
          parts: ['write'],
        })['fr-FR'],
      ).toEqual({
        messages: { invoices: { title: 'Factures', save: 'Save' } },
        pending: ['invoices.save'],
      });
    });
  });
});

describe('runPlan', () => {
  /** @type {string} */
  let root;
  const write = (/** @type {string} */ file, /** @type {string} */ content) =>
    writeIn(root, file, content);
  const read = (/** @type {string} */ file) =>
    fs.readFileSync(path.join(root, file), 'utf8');
  /** @param {string} locale */
  const messages = (locale) =>
    /** @type {unknown} */ (
      JSON.parse(read(`src/i18n/locales/${locale}.json`))
    );
  /** Every file under the root with its content. */
  const snapshot = () =>
    Object.fromEntries(
      /** @type {string[]} */ (
        fs.readdirSync(root, { recursive: true, encoding: 'utf8' })
      )
        .filter((file) => fs.statSync(path.join(root, file)).isFile())
        .sort()
        .map((file) => [file, read(file)]),
    );
  /** @param {Record<string, unknown>} source en-US only: others copy it */
  const english = (source) => ({
    'en-US': { messages: source, pending: [] },
  });
  /** @param {Partial<Plan>} overrides @returns {Plan} */
  const plan = (overrides) => ({
    title: 'user flow "errors"',
    creates: [
      { path: 'src/views/user/Errors/Startup/index.tsx', content: 'step' },
    ],
    edits: [
      {
        path: 'src/globals/paths.ts',
        marker: 'starter:gen flow-paths',
        insert: "errors: { startup: '/flow/errors/startup' },",
        description: 'paths.flow.errors',
      },
    ],
    copy: {},
    next: [],
    ...overrides,
  });

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'generator-test-'));
    const json = (/** @type {unknown} */ value) =>
      `${JSON.stringify(value, null, 2)}\n`;
    write('package.json', '{}\n');
    write('src/i18n/locales/en-US.json', json(existing));
    write('src/i18n/locales/es-ES.json', json(existing));
    // A locale can differ from the source (i18n:check reports it); it is
    // checked too.
    write(
      'src/i18n/locales/pt-BR.json',
      json({ ...existing, errors: { ...existing.errors, review: 'Revisão' } }),
    );
    write(
      'src/globals/paths.ts',
      'export const flowPaths = {\n  // starter:gen flow-paths\n};\n',
    );
  });
  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it.each([
    [
      'a text that would become a group',
      { errors: { startup: { title: 'Startup', body: 'Step' } } },
      'src/i18n/locales/en-US.json: "errors.startup" is a text; the plan would turn it into a group',
    ],
    [
      'a group that would become a text',
      { user: { nav: 'Navigation' } },
      'src/i18n/locales/en-US.json: "user.nav" is a group (user.nav.dashboard)',
    ],
    [
      'a replaced text',
      { user: { nav: { dashboard: 'Home' } } },
      'src/i18n/locales/en-US.json: "user.nav.dashboard" already exists',
    ],
    [
      'a conflict in one locale only',
      { errors: { review: { title: 'Review', body: 'Step' } } },
      'src/i18n/locales/pt-BR.json: "errors.review" is a text',
    ],
  ])(
    'refuses %s in dry runs and real runs, writing nothing',
    async (_case, copy, message) => {
      const before = snapshot();
      for (const dryRun of [true, false]) {
        const report = await runPlan(root, plan({ copy: english(copy) }), {
          dryRun,
        });
        expect(report.status).toBe('refused');
        expect(report.conflicts).toContainEqual(
          expect.objectContaining({
            code: 'copy',
            message: /** @type {unknown} */ (expect.stringContaining(message)),
          }),
        );
        expect(snapshot()).toEqual(before);
      }
    },
  );

  it('collects every reason to refuse at once', async () => {
    write('src/views/user/Errors/Startup/index.tsx', 'mine');
    const { conflicts } = await runPlan(
      root,
      plan({
        copy: english({ errors: { startup: { title: 'Startup' } } }),
        edits: [
          {
            path: 'src/globals/paths.ts',
            marker: 'starter:gen elsewhere',
            insert: '',
            description: 'something',
          },
        ],
      }),
      { dryRun: true },
    );
    expect(
      conflicts.map(({ code, path: file }) => `${code} ${file ?? ''}`),
    ).toEqual([
      'exists src/views/user/Errors/Startup/index.tsx',
      'marker src/globals/paths.ts',
      'copy src/i18n/locales/en-US.json',
      'copy src/i18n/locales/es-ES.json',
      'copy src/i18n/locales/pt-BR.json',
    ]);
  });

  it('refuses to create the same file twice', async () => {
    const step = {
      path: 'src/views/user/ReviewCheck/A1/index.tsx',
      content: '',
    };
    const report = await runPlan(
      root,
      plan({
        creates: [step, { ...step, path: step.path.replace('A1', 'a1') }],
      }),
      { dryRun: false },
    );
    expect(report.conflicts).toEqual([
      expect.objectContaining({
        code: 'duplicate',
        message: /** @type {unknown} */ (
          expect.stringContaining(
            'src/views/user/ReviewCheck/A1/index.tsx and src/views/user/ReviewCheck/a1/index.tsx',
          )
        ),
      }),
    ]);
  });

  it('applies what the dry run said, formatted, with every locale', async () => {
    const candidate = plan({
      copy: {
        ...english({ errors: { checkout: { title: 'Checkout' } } }),
        'pt-BR': {
          messages: { errors: { checkout: { title: 'Finalização' } } },
          pending: [],
        },
      },
      edits: [
        ...plan({}).edits,
        {
          path: 'src/nav.tsx',
          marker: 'starter:gen nav',
          insert: 'x',
          description: 'link it',
          optional: 'link it by hand',
        },
      ],
    });
    const before = snapshot();
    const preview = await runPlan(root, candidate, { dryRun: true });
    expect(preview).toMatchObject({
      version: 1,
      status: 'ready',
      creates: ['src/views/user/Errors/Startup/index.tsx'],
      edits: [
        {
          path: 'src/globals/paths.ts',
          marker: 'starter:gen flow-paths',
          change: 'paths.flow.errors',
        },
      ],
      copy: {
        keys: ['errors.checkout.title'],
        locales: ['en-US', 'es-ES', 'pt-BR'],
        pending: { 'es-ES': ['errors.checkout.title'] },
      },
      conflicts: [],
      manual: ['link it by hand'],
      verify: ['pnpm validate'],
    });
    expect(snapshot()).toEqual(before);

    const result = await runPlan(root, candidate, { dryRun: false });
    expect(result).toEqual({ ...preview, status: 'applied' });
    expect(read('src/views/user/Errors/Startup/index.tsx')).toBe('step;\n');
    expect(messages('pt-BR')).toMatchObject({
      errors: { review: 'Revisão', checkout: { title: 'Finalização' } },
    });
    expect(messages('es-ES')).toMatchObject({
      errors: { checkout: { title: 'Checkout' } },
    });
    expect(messages('pseudo')).toMatchObject({
      errors: { checkout: { title: 'ꞨĈĦĘĈĶØŨŦꞨ' } },
    });
    expect(JSON.parse(read('src/i18n/pending.json'))).toEqual({
      'es-ES': { 'errors.checkout.title': 'Checkout' },
    });
  });

  it('refuses code that does not parse, before writing', async () => {
    const before = snapshot();
    const report = await runPlan(
      root,
      plan({ creates: [{ path: 'src/broken.ts', content: 'const = ;' }] }),
      { dryRun: false },
    );
    expect(report.conflicts).toEqual([
      expect.objectContaining({ code: 'format', path: 'src/broken.ts' }),
    ]);
    expect(snapshot()).toEqual(before);
  });

  it('undoes everything when a write fails half-way', async () => {
    // A file where a folder has to be: only the write can find out.
    write('src/views', 'not a folder');
    const before = snapshot();
    const report = await runPlan(
      root,
      plan({ copy: english({ late: { title: 'Late' } }) }),
      { dryRun: false },
    );
    expect(report.status).toBe('failed');
    expect(report.conflicts).toEqual([
      expect.objectContaining({ code: 'write' }),
    ]);
    expect(snapshot()).toEqual(before);
  });
});
