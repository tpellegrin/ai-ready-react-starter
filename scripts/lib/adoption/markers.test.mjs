import { describe, expect, it } from 'vitest';

import { parseRegions, resolveRegions } from './markers.mjs';

const code = [
  'before',
  '// starter:demo-start',
  'demo();',
  '// starter:demo-else',
  '// product();',
  '// starter:demo-end',
  'after',
].join('\n');

/** @param {string} text @param {Record<string, 'remove' | 'keep'>} decisions @param {{ markdown?: boolean }} [options] */
const resolve = (text, decisions, options) =>
  resolveRegions(text, (group) => decisions[group] ?? 'leave', options);

describe('marker regions', () => {
  it('removes a region and uncomments its alternative', () => {
    expect(resolve(code, { demo: 'remove' }).text).toBe(
      'before\nproduct();\nafter',
    );
  });

  it('keeps the lines but not the markers when a profile keeps the group', () => {
    expect(resolve(code, { demo: 'keep' }).text).toBe('before\ndemo();\nafter');
  });

  it('leaves other groups alone', () => {
    const { text, applied } = resolve(code, { reference: 'remove' });
    expect(text).toBe(code);
    expect(applied).toEqual([]);
  });

  it('resolves nested regions: the outer decision wins, else both apply', () => {
    const nested = [
      '# starter:session-start',
      'a: 1',
      '# starter:demo-start',
      'b: 2',
      '# starter:demo-end',
      'c: 3',
      '# starter:session-end',
    ].join('\n');
    expect(resolve(nested, { session: 'remove' }).text).toBe('');
    expect(resolve(nested, { session: 'keep', demo: 'remove' }).text).toBe(
      'a: 1\nc: 3',
    );
    expect(resolve(nested, { demo: 'remove' }).text).toBe(
      '# starter:session-start\na: 1\nc: 3\n# starter:session-end',
    );
  });

  it('reads JSX comments, and in Markdown only whole-line HTML comments', () => {
    const jsx =
      '<a>\n  {/* starter:demo-start */}\n  <b />\n  {/* starter:demo-end */}\n</a>';
    expect(resolve(jsx, { demo: 'remove' }).text).toBe('<a>\n</a>');
    const prose =
      'Wrap it in `starter:demo-start` markers.\n\n<!-- starter:demo-start -->\n\nDemo.\n\n<!-- starter:demo-end -->\n';
    const { text, applied } = resolve(
      prose,
      { demo: 'remove' },
      { markdown: true },
    );
    expect(applied).toHaveLength(1);
    expect(text).toBe('Wrap it in `starter:demo-start` markers.\n\n');
  });

  it.each([
    ['a region that never ends', '// starter:demo-start\nx', /never closed/, 1],
    ['an end without a start', 'x\n// starter:demo-end', /without a match/, 2],
    [
      'overlapping regions',
      '// starter:demo-start\n// starter:reference-start\n// starter:demo-end\n// starter:reference-end',
      /not overlap/,
      3,
    ],
    [
      'an else branch in JSX',
      '{/* starter:demo-start */}\n{/* starter:demo-else */}\n{/* starter:demo-end */}',
      /need \/\/ or #/,
      2,
    ],
    [
      'a region inside an else branch',
      '// starter:demo-start\n// starter:demo-else\n// starter:reference-start\n// starter:reference-end\n// starter:demo-end',
      /cannot start inside the else branch/,
      3,
    ],
  ])('reports %s with its line', (_name, text, message, line) => {
    const { problems } = parseRegions(text);
    expect(problems[0]?.message).toMatch(message);
    expect(problems[0]?.line).toBe(line);
    // Nothing is changed when the structure is not certain.
    expect(resolve(text, { demo: 'remove', reference: 'remove' }).text).toBe(
      text,
    );
  });

  it('refuses an alternative that is not commented out', () => {
    const { text, problems } = resolve(code.replace('// product', 'product'), {
      demo: 'remove',
    });
    expect(problems).toEqual([
      { line: 5, message: 'else-branch lines must be commented with "//"' },
    ]);
    expect(text).toContain('starter:demo-start');
  });
});

describe("the generator templates' prefix", () => {
  const text = [
    'a',
    '// gen:write-start',
    'b',
    '// gen:delete-start',
    'c',
    '// gen:delete-end',
    '// gen:write-else',
    '// d',
    '// gen:write-end',
    '// starter:demo-start',
    'e',
    '// starter:demo-end',
  ].join('\n');

  it('keeps or removes parts of a template, and leaves the other vocabulary', () => {
    const only = (/** @type {string[]} */ ...kept) =>
      resolveRegions(
        text,
        (group) => (kept.includes(group) ? 'keep' : 'remove'),
        { prefix: 'gen' },
      ).text.split('\n');
    const rest = ['// starter:demo-start', 'e', '// starter:demo-end'];
    expect(only('write', 'delete')).toEqual(['a', 'b', 'c', ...rest]);
    expect(only('write')).toEqual(['a', 'b', ...rest]);
    expect(only()).toEqual(['a', 'd', ...rest]);
  });
});
