import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, describe, expect, it } from 'vitest';

const checkBuild = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'check-build.mjs',
);

/** @type {string[]} */
const dirs = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

/** The languages of the fixture's project, which load on demand. */
const LOCALES = ['src/i18n/locales/es-ES.json', 'src/i18n/locales/pt-BR.json'];
const BUDGETS = { initialJs: 10, onDemandJs: 10, css: 1, preloadedFonts: 10 };

/** A script of about this many kilobytes after gzip. @param {number} kb */
const script = (kb) => randomBytes(kb * 1024).toString('base64');

/**
 * A minimal finished build (dist/ + its module report) whose entry chunk
 * contains `modules`, inspected by `pnpm check:build`. `lazy` modules get a
 * chunk of their own (`page.js`), which shares `shared.js` with others;
 * `sources` are written to the project, `built` to dist/.
 * @param {string[]} modules
 * @param {{
 *   lazy?: string[], sources?: Record<string, string>,
 *   built?: Record<string, string>, budgets?: string | null,
 * }} [options]
 */
const inspect = (
  modules,
  {
    lazy = [],
    sources = {},
    built = {},
    budgets = JSON.stringify(BUDGETS),
  } = {},
) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'check-build-test-'));
  dirs.push(root);
  /** @param {string} file @param {string} text */
  const write = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  };
  for (const file of LOCALES) write(file, '{}');
  for (const [file, source] of Object.entries(sources)) write(file, source);
  if (budgets !== null) write('performance-budgets.json', budgets);
  const files = {
    'index.html': '<script type="module" src="/assets/index.js"></script>',
    'assets/index.js': 'export {};',
    'assets/page.js': 'export {};',
    'assets/shared.js': 'export {};',
    ...built,
  };
  for (const [file, text] of Object.entries(files)) write(`dist/${file}`, text);
  /** @param {string} name @param {object} chunk */
  const chunk = (name, chunk) => ({
    fileName: `assets/${name}.js`,
    isEntry: false,
    isDynamicEntry: false,
    facadeModule: null,
    imports: [],
    dynamicImports: [],
    modules: {},
    ...chunk,
  });
  /** @param {string[]} list */
  const sizes = (list) => Object.fromEntries(list.map((m) => [m, 10]));
  write(
    'reports/build/dist.json',
    JSON.stringify({
      mode: 'production',
      base: '/',
      assets: [],
      chunks: [
        chunk('index', {
          isEntry: true,
          facadeModule: 'src/main.tsx',
          dynamicImports: ['assets/page.js'],
          modules: sizes(modules),
        }),
        chunk('page', {
          isDynamicEntry: true,
          facadeModule: lazy[0] ?? null,
          imports: ['assets/shared.js', 'assets/index.js'],
          modules: sizes(lazy),
        }),
        chunk('shared', {}),
      ],
    }),
  );
  return spawnSync(process.execPath, [checkBuild], {
    cwd: root,
    encoding: 'utf8',
  });
};

describe('pnpm check:build', () => {
  it('refuses reference images, plans and evidence in a build', () => {
    const result = inspect([
      'src/main.tsx',
      'design/expense-overview/references/overview.png',
      'reports/design/expense-overview/run-1/report.json',
    ]);
    expect(result.status).toBe(1);
    expect(result.stderr + result.stdout).toContain(
      'design references, plans or evidence in the build: design/expense-overview/references/overview.png (assets/index.js), reports/design/expense-overview/run-1/report.json (assets/index.js)',
    );
  });

  it('does not report them when the build has none', () => {
    const result = inspect(['src/main.tsx']);
    expect(result.stderr + result.stdout).not.toContain(
      'design references, plans or evidence',
    );
  });

  describe('budgets', () => {
    it('counts what a page needs beyond the start, shared chunks included', () => {
      const result = inspect(['src/main.tsx'], {
        lazy: ['src/views/user/Items/index.tsx'],
        built: {
          'assets/index.js': script(8),
          'assets/page.js': script(6),
          'assets/shared.js': script(6),
        },
      });
      expect(result.status).toBe(1);
      expect(result.stderr).toMatch(
        /JS one page adds \(src\/views\/user\/Items\/index\.tsx\): 1[2-4]\.\d kB, allowed 10 kB/,
      );
      // The entry chunk is there already: not counted again, and within limits.
      expect(result.stderr).not.toContain('JS of every visit');
    });

    it('refuses a start that is too heavy', () => {
      const result = inspect(['src/main.tsx'], {
        built: { 'assets/index.js': script(12) },
      });
      expect(result.status).toBe(1);
      expect(result.stderr).toMatch(
        /JS of every visit: 1[2-4]\.\d kB, allowed 10 kB \(performance-budgets\.json\)/,
      );
    });

    it('counts preloaded fonts only, and accepts only WOFF2', () => {
      const html = (/** @type {string} */ font) =>
        `<link\n rel="preload" href="/assets/${font}" as="font" crossorigin />
         <script type="module" src="/assets/index.js"></script>`;
      const heavy = inspect(['src/main.tsx'], {
        built: {
          'index.html': html('text.woff2'),
          'assets/text.woff2': 'x'.repeat(12 * 1024),
          'assets/greek.woff2': 'x'.repeat(40 * 1024),
        },
      });
      expect(heavy.stderr).toMatch(/preloaded fonts: 12\.0 kB, allowed 10 kB/);

      const old = inspect(['src/main.tsx'], {
        built: { 'assets/text.ttf': 'font' },
      });
      expect(old.status).toBe(1);
      expect(old.stderr).toContain('convert it to WOFF2');
    });

    it.each([
      ['missing', null],
      ['not complete', JSON.stringify({ initialJs: 10 })],
      ['misspelled', JSON.stringify({ ...BUDGETS, initialJS: 1000 })],
    ])('does not pass when the budgets are %s', (_case, budgets) => {
      const result = inspect(['src/main.tsx'], { budgets });
      expect(result.status).toBe(2);
      expect(result.stderr).toContain(
        'performance-budgets.json is missing or not valid',
      );
    });
  });

  describe('the first download of a public website', () => {
    const manifest = (/** @type {string} */ profile) => ({
      'starter.manifest.json': JSON.stringify({ adoption: { profile } }),
    });
    const QUERY =
      'node_modules/.pnpm/@tanstack+query-core@5/node_modules/@tanstack/query-core/build/modern/query.js';

    it.each([
      ['src/api/client.ts', 'src/api/client.ts'],
      ['src/auth/AuthProvider.tsx', 'src/auth/AuthProvider.tsx'],
      // By name, once, however many files of it there are.
      ['@tanstack/query-core', QUERY, QUERY.replace('query.js', 'retryer.js')],
    ])('does not contain %s', (name, ...modules) => {
      const result = inspect(['src/main.tsx', ...modules], {
        lazy: LOCALES,
        sources: manifest('public'),
      });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(
        `Every visitor of this website downloads code for data or accounts: ${name}. Load`,
      );
    });

    it('may load it with a page that needs it', () => {
      const result = inspect(['src/main.tsx'], {
        lazy: [...LOCALES, 'src/api/client.ts', QUERY],
        sources: manifest('public'),
      });
      expect(result.stderr).toBe('');
      expect(result.status).toBe(0);
    });

    it('is a rule for websites only', () => {
      const result = inspect(['src/main.tsx', 'src/api/client.ts'], {
        lazy: LOCALES,
        sources: manifest('application'),
      });
      expect(result.status).toBe(0);
    });
  });

  describe('lazy pages', () => {
    const sources = {
      'src/views/user/index.tsx': `
        import { Home } from './Home';
        export const UserRoutes = [
          { path: '/', Component: Home },
          { path: '/items', lazy: () => import('./Items').then(({ Items }) => ({ Component: Items })) },
        ];
      `,
      'src/views/user/Items/index.tsx': 'export const Items = () => null;',
    };

    it('accepts a page its route table loads on demand', () => {
      const result = inspect(['src/main.tsx', 'src/views/user/index.tsx'], {
        lazy: ['src/views/user/Items/index.tsx', ...LOCALES],
        sources,
      });
      expect(result.stdout).toContain('3 modules checked to load on demand');
      expect(result.status).toBe(0);
    });

    it('refuses one that something also imports statically', () => {
      const result = inspect(
        ['src/main.tsx', 'src/views/user/Items/index.tsx'],
        { sources },
      );
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(
        'src/views/user/Items/index.tsx is in the initial bundle (assets/index.js) although it is loaded with import()',
      );
    });

    it('needs no list to maintain: a new lazy route is checked at once', () => {
      const result = inspect(['src/main.tsx', 'src/pages/Late.tsx'], {
        sources: {
          'src/views/guest/index.tsx':
            "export const GuestRoutes = [{ path: '/late', lazy: () => import('../../pages/Late') }];",
          'src/pages/Late.tsx': 'export const Late = () => null;',
        },
      });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(
        'src/pages/Late.tsx is in the initial bundle',
      );
    });
  });
});
