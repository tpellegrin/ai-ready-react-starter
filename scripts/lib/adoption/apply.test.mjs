import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, describe, expect, it } from 'vitest';

import { applyOperations, recoverInterrupted, WORK_DIR } from './apply.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
/** @type {string[]} */
const dirs = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

/** @param {string} dir @param {string} [at] @returns {Record<string, string>} every file and its content */
const tree = (dir, at = '') =>
  Object.fromEntries(
    fs
      .readdirSync(path.join(dir, at), { withFileTypes: true })
      .flatMap((entry) => {
        const file = at ? `${at}/${entry.name}` : entry.name;
        return entry.isDirectory()
          ? Object.entries(tree(dir, file))
          : [[file, fs.readFileSync(path.join(dir, file), 'utf8')]];
      }),
  );

const before = {
  'manifest.json': 'starter',
  'src/app.ts': 'demo + app',
  'src/demo/a.ts': 'a',
  'src/demo/deep/b.ts': 'b',
  'src/mine.ts': 'product',
};
/** @type {import('./plan.mjs').Operation[]} */
const operations = [
  { kind: 'delete', path: 'src/demo/a.ts', details: [] },
  { kind: 'delete', path: 'src/demo/deep/b.ts', details: [] },
  { kind: 'edit', path: 'src/app.ts', content: 'app', details: [] },
  { kind: 'create', path: 'src/new/page.ts', content: 'page', details: [] },
  { kind: 'edit', path: 'manifest.json', content: 'product', details: [] },
];
const after = {
  'manifest.json': 'product',
  'src/app.ts': 'app',
  'src/mine.ts': 'product',
  'src/new/page.ts': 'page',
};

const project = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'adopt-apply-'));
  dirs.push(dir);
  for (const [file, content] of Object.entries(before)) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), content);
  }
  return dir;
};

const CALLS = /** @type {const} */ ([
  'mkdirSync',
  'renameSync',
  'writeFileSync',
]);
/**
 * node:fs whose nth changing call does `effect` instead.
 * @param {number} failAt
 * @param {() => void} effect
 */
const faultyIo = (failAt, effect) => {
  let calls = 0;
  const count = () => {
    calls += 1;
    if (calls === failAt) effect();
  };
  /** @type {import('./apply.mjs').Io} */
  const io = {
    mkdirSync: /** @type {typeof fs.mkdirSync} */ (
      (
        /** @type {string} */ dir,
        /** @type {{ recursive: true }} */ options,
      ) => {
        count();
        return fs.mkdirSync(dir, options);
      }
    ),
    renameSync: (from, to) => {
      count();
      fs.renameSync(from, to);
    },
    writeFileSync: (file, content) => {
      count();
      fs.writeFileSync(file, content);
    },
  };
  return { io, calls: () => calls };
};
const totalCalls = () => {
  const { io, calls } = faultyIo(0, () => {});
  applyOperations(project(), operations, io);
  return calls();
};

describe('applying an adoption plan', () => {
  it('applies every operation, removes emptied folders and leaves no trace', () => {
    const dir = project();
    fs.chmodSync(path.join(dir, 'src/app.ts'), 0o755);
    applyOperations(dir, operations);
    expect(tree(dir)).toEqual(after);
    expect(fs.existsSync(path.join(dir, 'src/demo'))).toBe(false);
    expect(fs.statSync(path.join(dir, 'src/app.ts')).mode & 0o777).toBe(0o755);
  });

  it('changes nothing when any single file system call fails', () => {
    const total = totalCalls();
    expect(total).toBeGreaterThan(15);
    for (let failAt = 1; failAt <= total; failAt += 1) {
      const dir = project();
      const { io } = faultyIo(failAt, () => {
        throw new Error('disk full');
      });
      expect(
        () => applyOperations(dir, operations, io),
        `call ${failAt}`,
      ).toThrow('disk full');
      expect(tree(dir), `call ${failAt}`).toEqual(before);
    }
  });

  it('is undone by the next run when the process is killed half-way', () => {
    const total = totalCalls();
    // One early (staging), several while files move, one at the end.
    const moments = [3, total - 9, total - 6, total - 3, total];
    for (const killAt of moments) {
      const dir = project();
      const script = `
        import fs from 'node:fs';
        import { applyOperations } from ${JSON.stringify(path.join(here, 'apply.mjs'))};
        let calls = 0;
        const io = { ...fs };
        for (const name of ${JSON.stringify(CALLS)}) io[name] = (...args) => {
          calls += 1;
          if (calls === ${killAt}) process.kill(process.pid, 'SIGKILL');
          return fs[name](...args);
        };
        applyOperations(${JSON.stringify(dir)}, ${JSON.stringify(operations)}, io);`;
      const child = spawnSync(process.execPath, [
        '--input-type=module',
        '-e',
        script,
      ]);
      expect(child.signal, child.stderr.toString()).toBe('SIGKILL');
      expect(fs.existsSync(path.join(dir, WORK_DIR))).toBe(true);

      expect(recoverInterrupted(dir).blocked, `killed at ${killAt}`).toEqual(
        [],
      );
      expect(tree(dir), `killed at ${killAt}`).toEqual(before);
    }
  });

  it('does not overwrite work done after an interruption', () => {
    const dir = project();
    const entries = [
      { path: 'src/app.ts', had: true, writes: 'the hash of the new content' },
    ];
    fs.mkdirSync(path.join(dir, WORK_DIR, 'old/src'), { recursive: true });
    fs.writeFileSync(
      path.join(dir, WORK_DIR, 'journal.json'),
      JSON.stringify({ entries }),
    );
    fs.writeFileSync(path.join(dir, WORK_DIR, 'old/src/app.ts'), 'original');
    fs.writeFileSync(path.join(dir, 'src/app.ts'), 'edited since');

    expect(recoverInterrupted(dir)).toEqual({
      recovered: true,
      blocked: ['src/app.ts'],
    });
    expect(tree(dir)['src/app.ts']).toBe('edited since');
    expect(tree(dir)[`${WORK_DIR}/old/src/app.ts`]).toBe('original');
  });
});
