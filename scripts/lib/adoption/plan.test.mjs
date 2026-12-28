import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { parseJson } from '../files.mjs';
import { loadProject, MANIFEST_FILE } from '../project.mjs';

import { applyOperations } from './apply.mjs';
import { BASELINE_FILE, computeBaseline } from './baseline.mjs';
import { groupEffects, planAdoption } from './plan.mjs';

/** @type {string[]} */
const dirs = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

/** @param {string} dir @param {string} file @param {string} content */
const write = (dir, file, content) => {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  fs.writeFileSync(path.join(dir, file), content);
};
/** @param {string} dir @param {string} file */
const read = (dir, file) => fs.readFileSync(path.join(dir, file), 'utf8');
/**
 * @typedef {{
 *   scripts: Record<string, string>,
 *   nav: Record<string, string>, items: Record<string, string>, mine: string,
 *   groups: Record<string, { delete: string[] }>,
 *   released: unknown[], adoption: unknown,
 * }} Json  the parts of the JSON files these tests look at
 */
/** @param {string} dir @param {string} file */
const readJson = (dir, file) =>
  /** @type {Json} */ (parseJson(read(dir, file)));
/** @param {string} dir @param {string} file @param {(json: Json) => void} change */
const editJson = (dir, file, change) => {
  const json = readJson(dir, file);
  change(json);
  write(dir, file, JSON.stringify(json, null, 2));
};
/** @param {string} dir @param {string} [at] @returns {Record<string, string>} */
const tree = (dir, at = '') =>
  Object.fromEntries(
    fs
      .readdirSync(path.join(dir, at), { withFileTypes: true })
      .filter((entry) => entry.name !== '.git')
      .flatMap((entry) => {
        const file = at ? `${at}/${entry.name}` : entry.name;
        if (entry.isDirectory()) return Object.entries(tree(dir, file));
        const full = path.join(dir, file);
        return [
          [
            file,
            entry.isSymbolicLink()
              ? `→ ${fs.readlinkSync(full)}`
              : read(dir, file),
          ],
        ];
      }),
  );

const SOURCE = 'https://example.com/acme/starter';
const manifest = {
  starter: { name: 'starter', source: SOURCE, version: '2.0.0' },
  groups: {
    demo: {
      flag: '--remove-demo',
      description: 'Demo',
      delete: ['src/demo', '.env.demo'],
      packageScripts: ['build:demo'],
      i18nKeys: ['demo'],
    },
    reference: {
      flag: '--remove-reference',
      description: 'Reference',
      delete: ['src/features/items', 'src/demo/items.ts'],
      i18nKeys: ['items', 'nav.items', 'demo.items'],
    },
    upkeep: {
      description: 'Checks only the starter runs',
      packageScripts: ['adopt:check'],
    },
    session: { description: 'Sign-in', delete: ['src/session.ts'] },
  },
  profiles: {
    application: { description: 'App', keeps: ['session'] },
    public: {
      description: 'Site',
      removes: ['demo', 'reference', 'session'],
      files: ['scripts/profiles/public'],
    },
  },
  adoption: null,
};
const locale = (/** @type {string} */ l) => ({
  nav: { home: `Home ${l}`, items: `Items ${l}` },
  items: { title: `Items ${l}`, empty: `No items ${l}` },
  demo: { title: `Demo ${l}`, items: `Items ${l}` },
});
const APP = `import { session } from './session';

export const app = () => {
  // starter:demo-start
  import('./demo/index');
  // starter:demo-else
  // session('product');
  // starter:demo-end
  // starter:reference-start
  import('./features/items/index');
  // starter:reference-end
  // starter:session-start
  session('app');
  // starter:session-end
};
`;

/** A small starter with every kind of removable content. */
const starter = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'adopt-plan-'));
  dirs.push(dir);
  const files = {
    [MANIFEST_FILE]: JSON.stringify(manifest, null, 2),
    'package.json': JSON.stringify({
      scripts: { dev: 'vite', 'build:demo': 'vite demo', 'adopt:check': 'x' },
    }),
    '.gitignore': '*.local\n',
    '.prettierrc.json': '{ "singleQuote": true }',
    '.env.demo': 'VITE_DEMO=1\n',
    'src/app.ts': APP,
    'src/session.ts': 'export const session = (name: string) => name;\n',
    'src/demo/index.ts':
      '// starter:reference-start\nimport "./items";\n// starter:reference-end\nexport const demo = { a: 1 };\n',
    'src/demo/items.ts': 'export {};\n',
    'src/features/items/index.ts': 'export const items = [1, 2];\n',
    'src/i18n/locales/en-US.json': JSON.stringify(locale('en')),
    'src/i18n/locales/pt-BR.json': JSON.stringify(locale('pt')),
    'src/i18n/locales/pseudo.json': '{}',
    'README.md':
      '# Starter\n\n<!-- starter:demo-start -->\n\nDemo.\n\n<!-- starter:demo-end -->\n\nUse it.\n',
    'scripts/profiles/public/files/src/app.ts': "export const app = 'site';\n",
    'scripts/profiles/public/files/src/site.ts': 'export const site = 1;\n',
    'scripts/profiles/public/copy/en-US.json': '{"site":{"title":"Site"}}',
    'scripts/profiles/public/copy/pt-BR.json': '{"site":{"title":"Sítio"}}',
  };
  for (const [file, content] of Object.entries(files))
    write(dir, file, content);
  write(
    dir,
    BASELINE_FILE,
    JSON.stringify({
      $comment: 'test',
      ...computeBaseline(dir, loadProject(dir)),
      released: [],
    }),
  );
  return dir;
};

/** @param {string} dir @param {import('./plan.mjs').Request} request */
const plan = (dir, request) =>
  planAdoption({ root: dir, request, today: '2026-01-31' });
/** @param {string} dir @param {import('./plan.mjs').Request} request */
const adopt = async (dir, request) => {
  const planned = await plan(dir, request);
  expect(planned.conflicts).toEqual([]);
  applyOperations(dir, planned.operations);
  return planned;
};
/** @param {string} dir */
const git =
  (dir) =>
  (/** @type {string[]} */ ...args) =>
    execFileSync(
      'git',
      [
        ...['-c', 'user.name=t', '-c', 'user.email=t@localhost'],
        ...['-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null'],
        ...args,
      ],
      { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    ).trim();
/** @param {string} dir */
const record = (dir) =>
  /** @type {import('../project.mjs').Adoption} */ (
    readJson(dir, MANIFEST_FILE).adoption
  );

describe('first adoption', () => {
  it('removes one group with everything it owns, and nothing else', async () => {
    const dir = starter();
    const before = tree(dir);
    const planned = await plan(dir, { groups: ['demo'] });
    expect(tree(dir), 'planning writes nothing').toEqual(before);

    applyOperations(dir, planned.operations);
    const after = tree(dir);
    expect(Object.keys(after)).not.toContain('.env.demo');
    // Listed by the reference group too, but inside the demo's folder.
    expect(Object.keys(after).filter((f) => f.startsWith('src/demo'))).toEqual(
      [],
    );
    expect(after['src/app.ts']).toBe(`import { session } from './session';

export const app = () => {
  session('product');
  // starter:reference-start
  import('./features/items/index');
  // starter:reference-end
  session('app');
};
`);
    expect(after['README.md']).toBe('# Starter\n\nUse it.\n');
    expect(readJson(dir, 'package.json').scripts).toEqual({ dev: 'vite' });
    expect(JSON.parse(after['src/i18n/locales/pt-BR.json'] ?? '')).toEqual({
      nav: { home: 'Home pt', items: 'Items pt' },
      items: { title: 'Items pt', empty: 'No items pt' },
    });
    expect(after['src/i18n/locales/pseudo.json']).toContain('ꞨĦØMĘ');
    expect(record(dir)).toEqual({
      date: '2026-01-31',
      profile: 'application',
      removed: ['demo', 'upkeep'],
      starter: { version: '2.0.0', commit: null },
      project: null,
    });
  });

  it('gives the same project in any order, and combined', async () => {
    const [together, demoFirst, referenceFirst] = [
      starter(),
      starter(),
      starter(),
    ];
    await adopt(together, { groups: ['demo', 'reference'] });
    await adopt(demoFirst, { groups: ['demo'] });
    await adopt(demoFirst, { groups: ['reference'] });
    await adopt(referenceFirst, { groups: ['reference'] });
    await adopt(referenceFirst, { groups: ['demo'] });

    const result = { ...tree(together), [MANIFEST_FILE]: '' };
    expect({ ...tree(demoFirst), [MANIFEST_FILE]: '' }).toEqual(result);
    expect({ ...tree(referenceFirst), [MANIFEST_FILE]: '' }).toEqual(result);
    for (const dir of [demoFirst, referenceFirst]) {
      expect(record(dir).removed.toSorted()).toEqual([
        'demo',
        'reference',
        'upkeep',
      ]);
    }
  });

  it('accepts reformatted starter code, unrelated edits and files the project already deleted', async () => {
    const dir = starter();
    write(
      dir,
      'src/features/items/index.ts',
      'export const items = [\r\n  1,\r\n  2,\r\n]\r\n',
    );
    write(dir, 'src/demo/items.ts', 'export { }');
    write(dir, 'src/app.ts', `${APP}\nexport const mine = 1;\n`);
    editJson(dir, 'src/i18n/locales/en-US.json', (json) => {
      json.nav.home = 'Start';
      json.mine = 'Mine';
    });
    fs.rmSync(path.join(dir, 'src/demo/index.ts'));
    write(dir, 'src/demo/.DS_Store', 'junk');
    await adopt(dir, { groups: ['demo', 'reference'] });
    expect(read(dir, 'src/app.ts')).toContain('export const mine = 1;');
    expect(read(dir, 'src/i18n/locales/en-US.json')).toContain('"Start"');
    expect(fs.existsSync(path.join(dir, 'src/demo'))).toBe(false);
  });

  it('applies a profile: its groups, its files and its copy', async () => {
    const dir = starter();
    const planned = await adopt(dir, { profile: 'public' });
    expect(planned.pending).toEqual(['demo', 'reference', 'session', 'upkeep']);
    expect(read(dir, 'src/app.ts')).toBe("export const app = 'site';\n");
    expect(fs.existsSync(path.join(dir, 'src/site.ts'))).toBe(true);
    expect(fs.existsSync(path.join(dir, 'src/session.ts'))).toBe(false);
    expect(read(dir, 'src/i18n/locales/pt-BR.json')).toContain('Sítio');
    expect(record(dir).profile).toBe('public');
  });
});

describe('repeating adoption', () => {
  it('says what goes, what is gone already and what stays', async () => {
    const dir = starter();
    const say = async (/** @type {string[]} */ ...groups) => {
      const plan = await planAdoption({ root: dir, request: { groups } });
      return groupEffects(plan).map(
        ({ verb, name, note }) => `${verb} ${name}${note ? ` (${note})` : ''}`,
      );
    };
    expect(await say('demo')).toEqual([
      'removes demo',
      'removes upkeep',
      'keeps reference (later: --remove-reference)',
      'keeps session',
    ]);
    await adopt(dir, { groups: ['demo'] });
    expect(await say('reference')).toEqual([
      'removes reference',
      'gone demo (removed earlier)',
      'gone upkeep (removed earlier)',
      'keeps session',
    ]);
  });

  it('does nothing for removed groups, even when the product reuses their names', async () => {
    const dir = starter();
    await adopt(dir, { groups: ['reference'] });
    // The product builds its own "items", where the reference used to be.
    write(dir, 'src/features/items/index.ts', 'export const items = "ours";\n');
    editJson(dir, 'src/i18n/locales/en-US.json', (json) => {
      json.items = { title: 'Our items' };
    });
    const before = tree(dir);
    const again = await plan(dir, { groups: ['reference'] });
    expect(again).toMatchObject({
      status: 'nothing',
      already: ['reference'],
      operations: [],
      conflicts: [],
    });

    const both = await adopt(dir, { groups: ['demo', 'reference'] });
    expect(both.pending).toEqual(['demo']);
    expect(both.operations.map((o) => o.path)).not.toContain(
      'src/features/items/index.ts',
    );
    const after = tree(dir);
    expect(after['src/features/items/index.ts']).toBe(
      before['src/features/items/index.ts'],
    );
    expect(after['src/i18n/locales/en-US.json']).toContain('Our items');
    expect(record(dir)).toMatchObject({
      date: '2026-01-31',
      removed: ['reference', 'upkeep', 'demo'],
    });
  });

  it('keeps the profile: repeating it is fine, switching is a migration', async () => {
    const dir = starter();
    await adopt(dir, { groups: ['demo'] });
    expect(await plan(dir, { profile: 'application' })).toMatchObject({
      status: 'nothing',
    });
    expect(await plan(dir, { profile: 'public' })).toMatchObject({
      status: 'refused',
      operations: [],
      conflicts: [{ code: 'profile', path: MANIFEST_FILE }],
    });
  });
});

describe('refusals', () => {
  /** @type {Array<[string, (dir: string) => void, object]>} */
  const cases = [
    [
      'a new file inside a removed folder',
      (dir) => write(dir, 'src/features/items/ours.ts', 'export {};\n'),
      { code: 'unknown-file', path: 'src/features/items/ours.ts' },
    ],
    [
      'an ignored file inside a removed folder',
      (dir) => {
        git(dir)('init', '--quiet');
        write(dir, 'src/features/items/notes.local', 'keep me');
      },
      { code: 'unknown-file', path: 'src/features/items/notes.local' },
    ],
    [
      'an edited file',
      (dir) =>
        write(
          dir,
          'src/features/items/index.ts',
          'export const items = [3];\n',
        ),
      { code: 'edited-file', path: 'src/features/items/index.ts' },
    ],
    [
      'an edited region',
      (dir) =>
        write(
          dir,
          'src/app.ts',
          APP.replace("items/index');", "items/index');\n  ours();"),
        ),
      { code: 'edited-region', path: 'src/app.ts', line: 9 },
    ],
    [
      'edited copy',
      (dir) =>
        editJson(dir, 'src/i18n/locales/pt-BR.json', (json) => {
          json.items.title = 'Nossos itens';
        }),
      { code: 'edited-copy', path: 'src/i18n/locales/pt-BR.json' },
    ],
    [
      'copy added under a removed key',
      (dir) =>
        editJson(dir, 'src/i18n/locales/en-US.json', (json) => {
          json.items.ours = 'Ours';
        }),
      { code: 'edited-copy', path: 'src/i18n/locales/en-US.json' },
    ],
    [
      'copy in a locale the project added',
      (dir) =>
        write(
          dir,
          'src/i18n/locales/fr-FR.json',
          JSON.stringify({ items: locale('fr').items }),
        ),
      { code: 'edited-copy', path: 'src/i18n/locales/fr-FR.json' },
    ],
    [
      'an edited package script',
      (dir) =>
        editJson(dir, 'package.json', (json) => {
          json.scripts['adopt:check'] = 'ours';
        }),
      { code: 'edited-script', path: 'package.json' },
    ],
    [
      'product code that still uses the removed feature',
      (dir) =>
        write(
          dir,
          'src/ours.ts',
          "import {\n  items,\n} from './features/items';\n\nitems.at(0);\n",
        ),
      { code: 'import', path: 'src/ours.ts', line: 3 },
    ],
    [
      'product code that loads the removed feature on demand',
      (dir) =>
        write(
          dir,
          'src/ours.ts',
          "export const load = () => import('./features/items');\n",
        ),
      { code: 'import', path: 'src/ours.ts', line: 1 },
    ],
    [
      'a broken marker pair',
      (dir) =>
        write(
          dir,
          'src/app.ts',
          APP.replace('  // starter:reference-end\n', ''),
        ),
      { code: 'markers', path: 'src/app.ts' },
    ],
    [
      'a folder that is a link',
      (dir) => {
        const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'adopt-out-'));
        dirs.push(outside);
        fs.renameSync(
          path.join(dir, 'src/features/items'),
          path.join(outside, 'items'),
        );
        fs.symlinkSync(
          path.join(outside, 'items'),
          path.join(dir, 'src/features/items'),
        );
      },
      { code: 'link', path: 'src/features/items' },
    ],
    [
      'a link inside a removed folder',
      (dir) =>
        fs.symlinkSync(
          path.join(dir, 'src/app.ts'),
          path.join(dir, 'src/features/items/link.ts'),
        ),
      { code: 'link', path: 'src/features/items/link.ts' },
    ],
    [
      'a file that would not parse after the change',
      (dir) => write(dir, 'src/app.ts', `${APP}\nexport const = broken;\n`),
      { code: 'unreadable', path: 'src/app.ts' },
    ],
    [
      'a missing ownership proof',
      (dir) => fs.rmSync(path.join(dir, BASELINE_FILE)),
      { code: 'baseline', path: BASELINE_FILE },
    ],
  ];
  it.each(cases)(
    'refuses %s, says where, and changes nothing',
    async (_name, arrange, conflict) => {
      const dir = starter();
      arrange(dir);
      const before = tree(dir);
      const planned = await plan(dir, { groups: ['reference'] });
      expect(planned.status).toBe('refused');
      expect(planned.conflicts).toEqual([expect.objectContaining(conflict)]);
      expect(planned.conflicts[0]?.fix).toMatch(/\w+/);
      expect(tree(dir)).toEqual(before);
    },
  );

  it('does not follow a manifest path out of the project', async () => {
    const dir = starter();
    editJson(dir, MANIFEST_FILE, (json) => {
      json.groups.demo?.delete.push('../elsewhere');
    });
    await expect(plan(dir, { groups: ['demo'] })).rejects.toThrow(
      /not a path inside the project/,
    );
  });

  it('does not let a profile overwrite an edited file', async () => {
    const dir = starter();
    write(dir, 'src/app.ts', `${APP}\nexport const mine = 1;\n`);
    write(dir, 'src/site.ts', 'export const site = "ours";\n');
    const { status, conflicts } = await plan(dir, { profile: 'public' });
    expect(status).toBe('refused');
    expect(conflicts.map(({ code, path: file }) => [code, file])).toEqual([
      ['edited-file', 'src/app.ts'],
      ['exists', 'src/site.ts'],
    ]);
  });
});

describe('where the project comes from', () => {
  it('records a template’s own first commit as the project’s, not the starter’s', async () => {
    const dir = starter();
    const run = git(dir);
    run('init', '--quiet');
    run('add', '--all');
    run('commit', '--quiet', '-m', 'Initial commit');
    write(dir, 'src/new.ts', 'export {};\n');
    await adopt(dir, { groups: ['demo'] });
    expect(record(dir)).toMatchObject({
      starter: { version: '2.0.0', commit: null },
      project: { commit: run('rev-parse', 'HEAD'), uncommittedChanges: true },
    });
  });

  it('records the shared commit when a remote proves it', async () => {
    const dir = starter();
    const run = git(dir);
    run('init', '--quiet');
    run('add', '--all');
    run('commit', '--quiet', '-m', 'feat: starter');
    const shared = run('rev-parse', 'HEAD');
    run('remote', 'add', 'upstream', 'git@example.com:acme/starter.git');
    run('update-ref', 'refs/remotes/upstream/main', shared);
    write(dir, 'src/new.ts', 'export {};\n');
    run('add', '--all');
    run('commit', '--quiet', '-m', 'feat: ours');
    await adopt(dir, { groups: ['demo'] });
    expect(record(dir)).toMatchObject({
      starter: { version: '2.0.0', commit: shared },
      project: { commit: run('rev-parse', 'HEAD'), uncommittedChanges: false },
    });
  });
});

describe('projects adopted from an earlier version', () => {
  /** What 1.0 left behind: its record, and a manifest with today's groups. */
  const older = async () => {
    const dir = starter();
    await adopt(dir, { groups: ['demo'] });
    editJson(dir, MANIFEST_FILE, (json) => {
      json.adoption = {
        removed: ['demo'],
        date: '2025-06-01',
        starterRevision: { commit: 'a'.repeat(40), uncommittedChanges: false },
      };
    });
    return dir;
  };

  it('are left alone until something changes', async () => {
    const dir = await older();
    const before = tree(dir);
    expect(await plan(dir, { groups: ['demo'] })).toMatchObject({
      status: 'nothing',
    });
    expect(tree(dir)).toEqual(before);
  });

  it('get an honest record with their next removal, keeping date and commit', async () => {
    const dir = await older();
    await adopt(dir, { groups: ['reference'] });
    expect(record(dir)).toEqual({
      date: '2025-06-01',
      profile: 'application',
      removed: ['demo', 'reference', 'upkeep'],
      starter: { version: null, commit: null },
      project: { commit: 'a'.repeat(40), uncommittedChanges: false },
    });
  });

  it('can remove content an earlier release shipped', async () => {
    const dir = await older();
    const old = 'export const items = ["1.0"];\n';
    write(dir, 'src/features/items/index.ts', old);
    expect((await plan(dir, { groups: ['reference'] })).status).toBe('refused');

    // The new baseline knows what 1.0 contained.
    const { groups } = computeBaseline(dir, loadProject(dir));
    editJson(dir, BASELINE_FILE, (json) => {
      json.released = [{ version: '1.0.0', groups }];
    });
    await adopt(dir, { groups: ['reference'] });
    expect(fs.existsSync(path.join(dir, 'src/features'))).toBe(false);
  });

  it('resolve the markers of newer files with --after-update', async () => {
    const dir = await older();
    // Taken from the starter: the file has its regions again.
    write(dir, 'src/app.ts', APP);
    await adopt(dir, { afterUpdate: true });
    const app = read(dir, 'src/app.ts');
    expect(app).toContain("session('product')");
    expect(app).not.toMatch(/starter:(?:demo|session)/);
    expect(app).toContain('starter:reference-start');
    expect(record(dir)).toMatchObject({
      date: '2025-06-01',
      removed: ['demo', 'upkeep'],
    });
    expect(await plan(dir, { afterUpdate: true })).toMatchObject({
      status: 'nothing',
    });
  });
});

describe('--after-update', () => {
  const LOCALES = ['en-US', 'pt-BR'];
  /** @param {string} name */
  const localeFile = (name) => `src/i18n/locales/${name}.json`;
  /** A product without the demo, and what a commit of the starter's brings. */
  const updated = async () => {
    const source = starter();
    const dir = starter();
    await adopt(dir, { groups: ['demo'] });
    const before = tree(dir);
    for (const file of [
      ...['src/demo/index.ts', 'src/demo/items.ts', '.env.demo', 'src/app.ts'],
      ...['package.json', 'README.md', ...LOCALES.map(localeFile)],
    ]) {
      write(dir, file, read(source, file));
    }
    return { dir, before };
  };

  it('takes away again what the update brought of removed groups', async () => {
    const { dir, before } = await updated();
    expect(tree(dir)).not.toEqual(before);
    await adopt(dir, { afterUpdate: true });
    expect(tree(dir)).toEqual(before);
    expect(await plan(dir, { afterUpdate: true })).toMatchObject({
      status: 'nothing',
    });
  });

  it('leaves names alone that are the product’s by now', async () => {
    const { dir } = await updated();
    // A folder with work in it, a script and a text in one of two languages.
    write(dir, 'src/demo/ours.ts', 'export const ours = 1;\n');
    editJson(dir, 'package.json', (json) => {
      json.scripts['build:demo'] = 'ours';
    });
    editJson(dir, localeFile('pt-BR'), (json) => {
      Object.assign(json, { demo: { title: 'Nosso' } });
    });
    const { operations } = await adopt(dir, { afterUpdate: true });

    expect(operations.map(({ path: file }) => file)).toEqual(
      expect.not.arrayContaining([expect.stringMatching('src/demo')]),
    );
    expect(Object.keys(tree(dir))).toEqual(
      expect.arrayContaining([
        ...['src/demo/index.ts', 'src/demo/items.ts', 'src/demo/ours.ts'],
      ]),
    );
    expect(readJson(dir, 'package.json').scripts['build:demo']).toBe('ours');
    expect(readJson(dir, localeFile('pt-BR'))).toMatchObject({
      demo: { title: 'Nosso' },
    });
    expect(readJson(dir, localeFile('en-US'))).toMatchObject({
      demo: { title: 'Demo en' },
    });
    // What is provably the starter's still goes.
    expect(fs.existsSync(path.join(dir, '.env.demo'))).toBe(false);
    expect(read(dir, 'src/app.ts')).not.toContain('starter:demo');
  });

  it('does not remove what the product uses', async () => {
    const { dir } = await updated();
    write(dir, 'src/ours.ts', "import { demo } from './demo/index';\n");
    const planned = await plan(dir, { afterUpdate: true });
    expect(planned.status).toBe('refused');
    expect(planned.conflicts[0]).toMatchObject({ path: 'src/ours.ts' });
  });
});
