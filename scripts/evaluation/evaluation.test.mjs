import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { CAPABILITIES } from '../catalog/capabilities.mjs';

import {
  bundleOf,
  changesSince,
  layerOf,
  packagesSince,
  reuseOf,
  scopeOf,
  startOf,
  untranslatedSince,
} from './measure.mjs';
import { countOf, expectationsOf, flawsOf } from './score.mjs';
import { TASKS } from './tasks.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

/** @param {string} status @param {string} [skip] @param {string} [message] */
const result = (status, skip, message) => ({
  projectName: 'phone',
  annotations: skip ? [{ type: 'skip', description: skip }] : [],
  results: [{ status, ...(message ? { error: { message } } : {}) }],
});

describe('expectationsOf', () => {
  it('tells missing from broken, and takes the worst browser', () => {
    const expectations = expectationsOf({
      suites: [
        {
          specs: [
            { title: 'works', tests: [result('passed')] },
            { title: 'works', tests: [result('passed')] },
            {
              title: 'is not there',
              tests: [result('passed'), result('skipped', 'missing: a list')],
            },
            {
              title: 'fails',
              tests: [
                result('skipped', 'missing: a list'),
                result(
                  'failed',
                  undefined,
                  '\u001b[31mno rows\u001b[0m\n\n at',
                ),
              ],
            },
            {
              title: 'has no meaning on a phone',
              tests: [result('passed'), result('skipped', 'no Tab key')],
            },
          ],
          suites: [
            { specs: [{ title: 'inside', tests: [result('timedOut')] }] },
          ],
        },
      ],
    });
    expect(expectations).toEqual([
      { what: 'works', status: 'fulfilled', detail: '' },
      { what: 'is not there', status: 'missing', detail: 'a list' },
      { what: 'fails', status: 'broken', detail: 'phone: no rows · at' },
      { what: 'has no meaning on a phone', status: 'fulfilled', detail: '' },
      { what: 'inside', status: 'broken', detail: 'phone: timedOut' },
    ]);
    expect(countOf(expectations)).toEqual({
      total: 5,
      fulfilled: 2,
      missing: 1,
      broken: 2,
    });
  });
});

describe('flawsOf', () => {
  const works = { what: 'a list', status: /** @type {const} */ ('fulfilled') };
  const missing = {
    what: 'a search',
    status: /** @type {const} */ ('missing'),
  };
  const broken = { what: 'a sort', status: /** @type {const} */ ('broken') };
  /** @param {Array<typeof works | typeof missing | typeof broken>} all */
  const detailed = (...all) => all.map((one) => ({ ...one, detail: 'why' }));

  it('lets the commands leave work, but not do it wrongly', () => {
    const expectations = detailed(works, missing, broken);
    expect(flawsOf({ stage: 'commands', expectations, checks: null })).toEqual([
      'broken: a sort (why)',
    ]);
  });

  it('expects everything of a solution, and that its checks pass', () => {
    const checks = {
      failed: ['lint'],
      problems: ['lint: src/a.ts:4 boundaries/dependencies internal'],
    };
    expect(
      flawsOf({
        stage: 'complete',
        expectations: detailed(works, missing),
        checks,
      }),
    ).toEqual([
      'missing: a search (why)',
      'pnpm validate fails: lint',
      'lint: src/a.ts:4 boundaries/dependencies internal',
    ]);
  });
});

describe('measurements', () => {
  /** @type {string} */
  let dir;
  /** @param {string} file @param {string} text */
  const write = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), text);
  };
  /** @param {string[]} args */
  const git = (...args) =>
    spawnSync(
      'git',
      ['-c', 'user.name=t', '-c', 'user.email=t@localhost', ...args],
      { cwd: dir },
    );
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'evaluation-'));
    write('package.json', '{ "dependencies": { "react": "1" } }');
    write('src/i18n/locales/en-US.json', '{ "a": "One", "b": "Two" }');
    write('src/i18n/locales/pt-BR.json', '{ "a": "One", "b": "Dois" }');
    git('init', '--quiet');
    git('add', '--all');
    git('commit', '--quiet', '--no-verify', '-m', 'start');
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('sees committed, edited and new files since the start', () => {
    write('src/features/orders/api.ts', 'one\ntwo\n');
    git('add', '--all');
    git('commit', '--quiet', '--no-verify', '-m', 'work');
    write('src/features/orders/api.ts', 'one\ntwo\nthree\n');
    write('src/views/user/Orders/index.tsx', 'page\n');
    write('package.json', '{ "dependencies": { "react": "1", "maps": "2" } }');
    const base = startOf(dir);
    const changes = changesSince(dir, base);
    expect(scopeOf(changes)).toEqual([
      { layer: 'feature', created: 1, edited: 0, lines: 3 },
      { layer: 'page', created: 1, edited: 0, lines: 2 },
      { layer: 'dependencies', created: 0, edited: 1, lines: 1 },
    ]);
    expect(packagesSince(dir, base)).toEqual(['maps']);
  });

  it('finds new texts that are English in another language', () => {
    write(
      'src/i18n/locales/en-US.json',
      '{ "a": "One", "b": "Two", "c": "Three", "d": "Four" }',
    );
    write(
      'src/i18n/locales/pt-BR.json',
      '{ "a": "One", "b": "Dois", "c": "Three", "d": "Quatro" }',
    );
    // "a" was the same before: not this change's.
    expect(untranslatedSince(dir, startOf(dir))).toEqual(['pt-BR: c']);
  });

  it('counts what comes with the first visit apart from the rest', () => {
    write(
      'dist/index.html',
      '<script type="module" src="./assets/index-1.js"></script>',
    );
    /** @param {number} length */
    const numbers = (length) => Array.from({ length }, (_, i) => i * i).join();
    write('dist/assets/index-1.js', numbers(500));
    write('dist/assets/later-2.js', numbers(3000));
    const { firstVisitJs, allJs } = bundleOf(path.join(dir, 'dist'));
    expect(firstVisitJs).toBeGreaterThan(0);
    expect(allJs).toBeGreaterThan(firstVisitJs + 1);
  });
});

describe('reuseOf', () => {
  it('counts what product code shares and what it makes itself', () => {
    const reuse = reuseOf([
      {
        file: 'src/features/orders/components/OrderForm/index.tsx',
        text: "import { Button } from 'components/Button';\nimport { useForm } from 'react-hook-form';\nconst a = <input />;",
      },
      {
        file: 'src/features/orders/components/OrderForm/styles.ts',
        text: "import { up } from 'styles/media';\nconst _A = styled.div``;\nconst _B = styled(Button)``;",
      },
      { file: 'src/features/orders/api.ts', text: 'fetch(url)' },
      { file: 'src/features/orders/a.test.tsx', text: '<button />' },
    ]);
    expect(reuse).toEqual({
      sharedModules: ['components/Button', 'styles/media'],
      ownElements: 2,
      rawControls: 1,
      ownRequests: 1,
    });
  });
});

it('puts every file in one layer', () => {
  expect(
    [
      'src/features/orders/model.test.ts',
      'src/features/orders/model.ts',
      'src/components/Button/index.tsx',
      'src/i18n/locales/pt-BR.json',
      'vite.config.ts',
    ].map(layerOf),
  ).toEqual(['tests', 'feature', 'shared', 'words', 'tooling']);
});

describe('the tasks', () => {
  it.each(TASKS.map((task) => [task.id, task]))(
    '%s is complete',
    (id, task) => {
      const brief = fs.readFileSync(path.join(here, `briefs/${id}.md`), 'utf8');
      // The brief is what a customer writes: the way there is for the reader.
      expect(brief).not.toMatch(
        /pnpm|component|combobox|dialog|hook|query|recipe|catalog|generator|src\//i,
      );
      expect(fs.existsSync(path.join(here, `oracles/${id}.spec.ts`))).toBe(
        true,
      );
      if (task.solution) {
        expect(
          fs.existsSync(path.join(here, '..', task.solution, 'overlay.json')),
        ).toBe(true);
      }
      const known = new Set(CAPABILITIES.map((capability) => capability.id));
      for (const { expects } of task.questions) {
        for (const answer of expects ?? []) expect(known).toContain(answer);
      }
    },
  );
});
