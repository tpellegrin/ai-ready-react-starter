// @ts-check
/**
 * Questions about the platform that need no browser: does the catalog lead
 * from the words of a task to the right answer, and does adoption leave
 * alone what belongs to the product?
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { parseJson } from '../lib/files.mjs';
import { createWorkspace } from '../lib/workspace.mjs';

/**
 * @typedef {import('./run.mjs').Revision} Revision
 * @typedef {import('./score.mjs').Expectation} Expectation
 * @typedef {{ ask: string, expects: string[] | null }} Question
 * @typedef {{ ask: string, expects: string[] | null, found: string[], isRight: boolean, isAmongThree: boolean }} Finding
 */

/**
 * What the catalog of a revision answers. `expects: null` is right when it
 * offers nothing as a solution: no result, or one it says is not included.
 * @param {Revision} revision
 * @param {Question[]} questions
 * @returns {Finding[] | null} null when it cannot be asked in words
 */
export const askCatalog = (revision, questions) => {
  /** @type {Finding[]} */
  const findings = [];
  for (const { ask, expects } of questions) {
    const { stdout } = spawnSync(
      'node',
      ['scripts/catalog.mjs', '--task', ask, '--json'],
      { cwd: revision.root, encoding: 'utf8' },
    );
    /** @type {{ results: Array<{ id: string, kind: string, isSure: boolean }> }} */
    let answer;
    try {
      answer = /** @type {typeof answer} */ (parseJson(stdout));
    } catch {
      return null;
    }
    const found = answer.results.slice(0, 3);
    const [first] = found;
    findings.push({
      ask,
      expects,
      found: found.map(
        ({ id, kind, isSure }) =>
          `${id}${kind === 'missing' ? ' (not included)' : isSure ? '' : ' (not sure)'}`,
      ),
      isRight: expects
        ? !!first && expects.includes(first.id)
        : !first || first.kind === 'missing',
      isAmongThree: expects
        ? found.some(({ id }) => expects.includes(id))
        : !found.some(({ kind, isSure }) => kind !== 'missing' && isSure),
    });
  }
  return findings;
};

const ADOPT = ['scripts/adopt.mjs', '--remove-demo', '--remove-reference'];

/** @param {string} dir @param {string} file @param {string} text */
const write = (dir, file, text) => {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  fs.writeFileSync(path.join(dir, file), text);
};

/**
 * What adoption must never do, on a copy of the revision.
 * @param {Revision} revision
 * @returns {Expectation[]}
 */
export const probeAdoption = (revision) => {
  /** @type {Expectation[]} */
  const expectations = [];
  /** @param {string} what @param {boolean} isTrue @param {string} detail */
  const expect = (what, isTrue, detail) =>
    expectations.push({
      what,
      status: isTrue ? 'fulfilled' : 'broken',
      detail: isTrue ? '' : detail,
    });
  /** @param {(workspace: ReturnType<typeof createWorkspace>) => void} probe */
  const inCopy = (probe) => {
    const workspace = createWorkspace(revision.root, 'starter-eval-adopt-', {
      git: true,
    });
    try {
      probe(workspace);
    } finally {
      workspace.cleanup();
    }
  };

  inCopy((workspace) => {
    workspace.run('node', ADOPT, { quiet: true });
    // The product's own feature has the name of the removed example.
    const own = 'src/features/resources/index.ts';
    write(workspace.dir, own, 'export const planned = 3;\n');
    workspace.commit('feat: resources of our own');
    workspace.run('node', ADOPT, { quiet: true });
    expect(
      'adopting again leaves a feature of the product alone',
      workspace.changes() === '',
      `changed: ${workspace.changes().split('\n').slice(0, 5).join(', ')}`,
    );
    const { output } = workspace.run('node', ['scripts/verify.mjs', '--list'], {
      quiet: true,
    });
    expect(
      'the checks of a product have no step that only the starter can run',
      !/^\s*adoption\b/m.test(output),
      '"adoption" is one of its steps',
    );
  });

  inCopy((workspace) => {
    const note = 'src/demo/our-notes.md';
    write(workspace.dir, note, 'Written before the demo was removed.\n');
    const { status } = workspace.run('node', ADOPT, { quiet: true });
    const isThere = fs.existsSync(path.join(workspace.dir, note));
    expect(
      'a file somebody added to a removed folder is not deleted without a word',
      isThere && status !== 0,
      isThere ? 'it was kept, but nothing was said' : `${note} was deleted`,
    );
  });
  return expectations;
};
