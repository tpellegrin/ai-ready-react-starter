import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { CAPABILITIES, SYNONYMS } from '../catalog/capabilities.mjs';

import {
  describeCapability,
  EXAMPLES_DIR,
  findCapabilities,
  missingHere,
} from './capabilities.mjs';
import { wordsOf } from './capability-words.mjs';
import { loadCatalog } from './catalog.mjs';
import { listProjectFiles, parseJson } from './files.mjs';
import { headingAnchors } from './markdown.mjs';

/** @typedef {import('./capabilities.mjs').Capability} Capability */

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);
const exists = (/** @type {string} */ file) =>
  fs.existsSync(path.join(root, file));
const read = (/** @type {string} */ file) =>
  fs.readFileSync(path.join(root, file), 'utf8');

/** What this project can offer: a profile or an adoption may leave parts out. */
const here = CAPABILITIES.filter((item) => !missingHere(root, item).length);

const { $comment: _, ...questions } = /** @type {Record<string, string[]>} */ (
  parseJson(read('scripts/catalog/search-cases.json'))
);
/** `expect` is the entry that has to come first; null: nothing fits. */
const cases = Object.entries(questions).flatMap(([id, tasks]) =>
  tasks.map((task) => ({ task, expect: id === 'nothing' ? null : id })),
);

describe('what the catalog recommends', () => {
  it('has unique ids, and offers most of itself in this project', () => {
    const ids = CAPABILITIES.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(here.length).toBeGreaterThan(CAPABILITIES.length / 2);
  });

  it(
    'imports what exists, and shows it in the example',
    { timeout: 30_000 },
    () => {
      const exported = new Set(
        loadCatalog(root).flatMap((entry) =>
          entry.exports.map(({ name }) => `${entry.importPath}#${name}`),
        ),
      );
      const problems = here.flatMap(({ id, use = [], example }) =>
        use.flatMap((entry) => {
          const [module = '', name = ''] = entry.split('#');
          const file = ['.ts', '.tsx', '/index.ts', '/index.tsx']
            .map((suffix) => `src/${module}${suffix}`)
            .find(exists);
          const isExported =
            exported.has(entry) ||
            (file !== undefined &&
              new RegExp(
                `export (?:const|function|class) ${name}\\b|export \\{[^}]*\\b${name}\\b[^}]*\\}`,
              ).test(read(file)));
          const isShown =
            example !== undefined &&
            new RegExp(
              `import \\{[^}]*\\b${name}\\b[^}]*\\} from '${module}'`,
            ).test(read(`${EXAMPLES_DIR}/${example}`));
          return [
            ...(isExported ? [] : [`${id}: ${entry} does not exist`]),
            ...(isShown
              ? []
              : [`${id}: ${example ?? 'no example'} lacks ${name}`]),
          ];
        }),
      );
      expect(problems).toEqual([]);
    },
  );

  it('points at files, headings and scripts that exist', () => {
    const { scripts } = /** @type {{ scripts: Record<string, string> }} */ (
      parseJson(read('package.json'))
    );
    const problems = here.flatMap(({ id, edit = [], commands = [], docs }) => {
      const [file = '', anchor] = (docs ?? '').split('#');
      return [
        ...edit.filter((at) => !exists(at)).map((at) => `${id}: ${at}`),
        ...commands
          .filter((command) => !((command.split(' ')[1] ?? '') in scripts))
          .map((command) => `${id}: ${command}`),
        ...(docs && !exists(file) ? [`${id}: ${docs}`] : []),
        ...(anchor && exists(file) && !headingAnchors(read(file)).has(anchor)
          ? [`${id}: ${docs} has no such heading`]
          : []),
      ];
    });
    expect(problems).toEqual([]);
  });

  it('has phrases that say something, each for one entry only', () => {
    /** @type {Map<string, string>} */
    const owners = new Map();
    const problems = CAPABILITIES.flatMap(({ id, task, phrases }) =>
      [task, ...phrases].flatMap((phrase) => {
        const words = wordsOf(phrase).sort().join(' ');
        const owner = owners.get(words) ?? id;
        owners.set(words, owner);
        if (!words)
          return [`${id}: "${phrase}" has only words that are ignored`];
        return owner === id ? [] : [`${id}: "${phrase}" is also ${owner}`];
      }),
    );
    expect(problems).toEqual([]);
  });

  it('says what is left to decide for everything that is not included', () => {
    for (const { id, kind, decide = [], use, commands } of CAPABILITIES) {
      if (kind !== 'missing') continue;
      expect(decide, id).not.toHaveLength(0);
      expect([use, commands], id).toEqual([undefined, undefined]);
    }
  });
});

/** What businesses keep records of; the answers must not depend on it. */
const NOUNS = `customer invoice order project product patient booking task
  contract address document payment company course`.split(/\s+/);
const article = (/** @type {string} */ noun) =>
  /^[aeiou]/.test(noun) ? `an ${noun}` : `a ${noun}`;
const plural = (/** @type {string} */ noun) =>
  noun.replace(/y$/, 'ie').replace(/s$/, 'se') + 's';

const EDIT = ['edit-in-dialog', 'form', 'record-workspace'];
const LIST = ['read-only-list', 'data-table', 'record-workspace'];
const SEARCH = [...LIST, 'shareable-search', 'search-box'];
/** @type {Array<[string, string[], ((noun: string) => string)?]>} */
const VERBS = [
  ['edit', EDIT],
  ['change', EDIT],
  ['correct', EDIT],
  ['let people update', EDIT],
  ['create', EDIT],
  ['add', EDIT],
  ['enter', EDIT],
  ['delete', ['confirm-delete']],
  ['remove', ['confirm-delete']],
  ['list', LIST, plural],
  ['show all', LIST, plural],
  ['an overview of all', LIST, plural],
  ['search', SEARCH, plural],
  ['look for', SEARCH, article],
  ['filter', SEARCH, plural],
  ['sort', SEARCH, plural],
  ['show', ['record-page']],
  ['open', ['record-page']],
  ['show the details of', ['record-page']],
  ['a page for', ['record-page']],
  ['manage', ['record-workspace'], plural],
  ['show the status of', ['status-label']],
  ['choose', ['pick-from-many']],
];
const PLAIN_REQUESTS = VERBS.map(([verb, expects, form = article]) => ({
  verb,
  expects,
  ask: (/** @type {string} */ noun) => `${verb} ${form(noun)}`,
}));

describe('findCapabilities', () => {
  it.each(cases.filter(({ expect: id }) => id !== null))(
    'finds $expect for "$task"',
    ({ task, expect: id }) => {
      expect(findCapabilities(task)[0]?.capability.id).toBe(id);
    },
  );

  it.each(cases.filter(({ expect: id }) => id === null))(
    'recommends nothing for "$task"',
    ({ task }) => {
      expect(findCapabilities(task).filter(({ isSure }) => isSure)).toEqual([]);
    },
  );

  // Whoever starts asks the plainest things first.
  it.each(PLAIN_REQUESTS)('answers "$verb a customer"', ({ ask, expects }) => {
    const wrong = NOUNS.map(ask).flatMap((task) => {
      const [best] = findCapabilities(task);
      const id = best?.capability.id ?? 'nothing';
      return best?.isSure && expects.includes(id) ? [] : [`${task} → ${id}`];
    });
    expect(wrong).toEqual([]);
  });

  it('is certain only if one phrase says about the same', () => {
    /** @param {string} id @param {string[]} phrases @returns {Capability} */
    const entry = (id, phrases) => ({ id, kind: 'recipe', task: id, phrases });
    const scattered = entry('scattered', [
      'paint the garden fence',
      'water flowers in summer',
    ]);
    const [match] = findCapabilities('paint flowers', [
      scattered,
      entry('other', ['repair a bicycle']),
    ]);
    expect(match).toMatchObject({ capability: scattered, isSure: false });
  });

  it('answers every question the documentation asks', () => {
    const answers = new Map(cases.map(({ task, expect: id }) => [task, id]));
    const asked = [
      ...listProjectFiles(root).filter((file) => file.endsWith('.md')),
      'scripts/catalog.mjs',
    ].flatMap((file) =>
      [...read(file).matchAll(/catalog --task "([^"<…]+)"/g)].map(
        ([, task = '']) => ({ file, task }),
      ),
    );
    expect(asked.length).toBeGreaterThan(0);
    const wrong = asked.filter(({ task }) => {
      const [best] = findCapabilities(task);
      // A new example? Add it to search-cases.json, with the right answer.
      return !best?.isSure || best.capability.id !== answers.get(task);
    });
    expect(wrong).toEqual([]);
  });

  it('asks with other words than the entries use', () => {
    const phrases = new Set(
      CAPABILITIES.flatMap(({ task, phrases: list }) => [task, ...list]).map(
        (text) => text.toLowerCase(),
      ),
    );
    expect(cases.filter(({ task }) => phrases.has(task.toLowerCase()))).toEqual(
      [],
    );
  });

  it('returns an entry by its id, and nothing for words nobody knows', () => {
    const [match, ...others] = findCapabilities('confirm-delete');
    expect(match).toMatchObject({ score: 1, isSure: true });
    expect(others).toEqual([]);
    expect(findCapabilities('quantum entanglement')).toEqual([]);
    expect(findCapabilities('how do I')).toEqual([]);
  });

  it('treats forms and synonyms of a word alike', () => {
    expect(wordsOf('saving')).toEqual(wordsOf('saved'));
    expect(wordsOf('Deleting categories')).toEqual(wordsOf('remove category'));
  });

  it.each([
    ['signed in', 'logged in'],
    ['signing in', 'log-in'],
    ['signed out', 'logging out'],
    ['in several stages', 'in steps'],
    ['a pop-up', 'a dialog'],
    ['correct an address', 'edit a customer'],
    ['change the order of the rows', 'reorder the rows'],
    ['sort order', 'sort'],
  ])('reads "%s" like "%s"', (text, same) => {
    expect(wordsOf(text)).toEqual(wordsOf(same));
  });

  it.each([
    ['the address of a page', 'a customer'],
    ['narrow it down', 'the server is down'],
    ['type part of a name', 'divide a page'],
    ['an identity provider', 'our brand identity'],
  ])('tells "%s" from "%s"', (text, other) => {
    const shared = wordsOf(other).filter((word) =>
      wordsOf(text).includes(word),
    );
    expect(shared).toEqual([]);
  });

  it('knows each word in one meaning, whatever its form', () => {
    const words = SYNONYMS.map(
      (group) => new Set(group.split(' ').flatMap(wordsOf)),
    );
    expect(words.filter((group) => group.size !== 1)).toEqual([]);
    const all = words.flatMap((group) => [...group]);
    expect(all.filter((word, at) => all.indexOf(word) !== at)).toEqual([]);
  });
});

describe('missingHere', () => {
  /** @type {Capability} */
  const capability = {
    id: 'x',
    kind: 'component',
    task: 'X',
    phrases: [],
    needs: ['src/no/such/folder', 'package.json'],
    seen: ['package.json', 'src/no/such/file.ts'],
  };

  it('names what a project does not have, and never points at it', () => {
    expect(missingHere(root, capability)).toEqual(['src/no/such/folder']);
    expect(describeCapability(root, capability).seen).toEqual(['package.json']);
  });
});
