import { describe, expect, it } from 'vitest';

import { isProjectPath, ManifestError, parseManifest } from './project.mjs';

const starter = {
  starter: {
    name: 'ai-ready-react-starter',
    source: 'https://example.com/starter',
    version: '2.0.0',
  },
  groups: {
    demo: { flag: '--remove-demo', description: 'Demo', delete: ['src/demo'] },
  },
  profiles: { application: { description: 'App' } },
  adoption: /** @type {unknown} */ (null),
};
const record = {
  date: '2026-01-31',
  profile: 'mixed',
  removed: ['demo'],
  starter: { version: '2.0.0', commit: null },
  project: { commit: 'a'.repeat(40), uncommittedChanges: false },
};
/** @param {Record<string, unknown>} [changes] */
const parse = (changes = {}) =>
  parseManifest(JSON.stringify({ ...starter, ...changes }));
/** @param {() => unknown} run @returns {string[]} */
const problemsOf = (run) => {
  try {
    run();
  } catch (error) {
    if (error instanceof ManifestError) return error.problems;
    throw error;
  }
  return [];
};

describe('project mode', () => {
  it('is "starter" while adoption is null and "product" once it is recorded', () => {
    expect(parse()).toMatchObject({ mode: 'starter', removed: [] });
    expect(parse({ adoption: record })).toMatchObject({
      mode: 'product',
      profile: 'mixed',
      removed: ['demo'],
      outdatedRecord: false,
    });
  });

  it('reads the record older versions wrote, without guessing release or commit', () => {
    const project = parse({
      adoption: {
        removed: ['demo'],
        date: '2026-01-31',
        starterRevision: { commit: 'b'.repeat(40), uncommittedChanges: true },
      },
    });
    expect(project).toMatchObject({
      mode: 'product',
      profile: 'application',
      outdatedRecord: true,
      adoption: {
        starter: { version: null, commit: null },
        project: { commit: 'b'.repeat(40), uncommittedChanges: true },
      },
    });
  });

  it.each([
    ['text that is not JSON', () => parseManifest('{'), /^not JSON/],
    [
      'no adoption field',
      () => {
        const { adoption: _, ...rest } = starter;
        return parseManifest(JSON.stringify(rest));
      },
      /^adoption: is missing/,
    ],
    ['an empty record', () => parse({ adoption: {} }), /^adoption\.removed/],
    ['a truthy non-record', () => parse({ adoption: true }), /^adoption/],
    [
      'an unknown profile',
      () => parse({ adoption: { ...record, profile: 'shop' } }),
      /^adoption\.profile/,
    ],
    [
      'an unknown removed group',
      () => parse({ adoption: { ...record, removed: ['extras'] } }),
      /unknown group "extras"/,
    ],
    [
      'a path that leaves the project',
      () =>
        parse({
          groups: { demo: { description: 'Demo', delete: ['src/../../x'] } },
        }),
      /not a path inside the project/,
    ],
  ])('refuses %s instead of guessing a mode', (_name, run, problem) => {
    expect(problemsOf(run)).toContainEqual(expect.stringMatching(problem));
  });

  it.each([
    ['src/demo', true],
    ['.env.demo', true],
    ['', false],
    ['.', false],
    ['/etc', false],
    ['src//demo', false],
    ['src/../demo', false],
    ['..', false],
    ['C:/x', false],
    ['src\\demo', false],
    ['.git/hooks', false],
    ['node_modules/x', false],
  ])('isProjectPath(%j) is %s', (value, expected) => {
    expect(isProjectPath(value)).toBe(expected);
  });
});
