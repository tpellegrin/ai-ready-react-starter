// @ts-check
/**
 * Finds what the platform offers for a task said in ordinary words
 * (`pnpm catalog --task "ask before removing a row"`).
 *
 * The entries are curated in scripts/catalog/capabilities.mjs: which task,
 * which import or command, what it already handles, what the product still
 * decides. Everything that can be a fact is checked instead of written:
 * examples are files that compile and are used once by a test, and paths,
 * scripts and headings must exist (scripts/lib/capabilities.test.mjs).
 *
 * The answer is the same on every machine. The name of a thing ("a navbar")
 * is looked up (capability-names.mjs); any other question is compared word by
 * word (capability-words.mjs), and rare words count more than frequent ones.
 * A result says whether it is a recommendation or only the closest thing
 * there is; a task with no familiar word gets none.
 */
import fs from 'node:fs';
import path from 'node:path';

import { CAPABILITIES } from '../catalog/capabilities.mjs';

import { namedEntries, withoutLeadIn } from './capability-names.mjs';
import { oncePer, wordsOf } from './capability-words.mjs';

/**
 * - component: installed, import it.
 * - composition: installed parts, put together as in the example.
 * - generator: a command writes the code, which is then yours.
 * - recipe: a place to edit and rules to follow.
 * - optional: prepared, but needs a package, a service or a decision first.
 * - missing: not here. Says what to consider before building it.
 *
 * @typedef {'component' | 'composition' | 'generator' | 'recipe' | 'optional' | 'missing'} CapabilityKind
 * @typedef {{
 *   id: string,
 *   kind: CapabilityKind,
 *   task: string,
 *   names?: string[],
 *   phrases: string[],
 *   use?: string[],
 *   commands?: string[],
 *   example?: string,
 *   edit?: string[],
 *   seen?: string[],
 *   handles?: string[],
 *   decide?: string[],
 *   test?: string,
 *   not?: string,
 *   docs?: string,
 *   needs?: string[],
 * }} Capability
 * @typedef {{ capability: Capability, score: number, isSure: boolean }} Match
 */

export const EXAMPLES_DIR = 'scripts/catalog/examples';

/** Below this, an entry has too little in common with the task to be named. */
const RELATED = 0.4;
/** Others are listed only if they come this close to the best one. */
const CLOSE = 0.6;
/**
 * To recommend an entry, enough of the task was understood, one of its
 * phrases says about the same, and the entry knows most of what was asked.
 * Words scattered over several phrases mean nothing together, and one word
 * in common proves nothing unless it is all that was asked: "call the
 * backend" shares "backend" with a dozen entries.
 */
const SURE = 0.5;
const KNOWS = 0.6;

/** The entries as words, and how many entries know each word. */
const indexOf = oncePer((/** @type {readonly Capability[]} */ capabilities) => {
  const entries = capabilities.map((capability) => {
    const phrases = [capability.task, ...capability.phrases].map(wordsOf);
    return { capability, phrases, words: new Set(phrases.flat()) };
  });
  /** @type {Map<string, number>} */
  const users = new Map();
  for (const { words } of entries)
    for (const word of words) users.set(word, (users.get(word) ?? 0) + 1);
  return { entries, users };
});

/**
 * Entries by the words they share with a task, best first.
 *
 * `score` compares the entries by the words they know. `isSure` also looks
 * at the words none of them knows: "translate speech" is related to
 * translating copy, but "speech" says that something else may be meant.
 * @param {string} task
 * @param {readonly Capability[]} capabilities
 * @returns {{ matches: Match[], isKnown: (text: string) => boolean }}
 */
const compareWords = (task, capabilities) => {
  const { entries, users } = indexOf(capabilities);
  /** Rare words say more. @param {string} word */
  const weight = (word) =>
    Math.log(1 + capabilities.length / (1 + (users.get(word) ?? 0)));
  /** @param {readonly string[]} words */
  const total = (words) => words.reduce((sum, word) => sum + weight(word), 0);

  const has = (/** @type {string} */ word) => users.has(word);
  const isKnown = (/** @type {string} */ text) => wordsOf(text).every(has);

  const asked = wordsOf(task);
  const known = asked.filter(has);
  if (!known.length) return { matches: [], isKnown };
  const understood = total(known) / total(asked);

  const matches = entries
    .map(({ capability, phrases, words }) => {
      const covered =
        total(known.filter((word) => words.has(word))) / total(known);
      const alike = phrases.map((phrase) => {
        const shared = known.filter((word) => phrase.includes(word));
        const isTelling =
          shared.length > 1 || (phrase.length === 1 && asked.length === 1);
        const likeness = (2 * total(shared)) / (total(known) + total(phrase));
        return { likeness, isTelling };
      });
      const best = Math.max(...alike.map(({ likeness }) => likeness));
      const saysTheSame = alike.some(
        ({ likeness, isTelling }) => isTelling && likeness * understood >= SURE,
      );
      const score = (covered + best) / 2;
      return {
        capability,
        score: Math.round(score * 1000) / 1000,
        isSure: saysTheSame && covered * understood >= KNOWS,
      };
    })
    .sort(
      (a, b) =>
        b.score - a.score || a.capability.id.localeCompare(b.capability.id),
    );
  return { matches, isKnown };
};

/**
 * Entries for a task, best first.
 *
 * - An entry's id returns exactly that entry.
 * - A name ("a navbar", "a navbar with our logo") recommends the entry that
 *   has it; if several do, they come first and none is recommended.
 * - Anything else is compared word by word.
 * @param {string} task
 * @param {readonly Capability[]} [capabilities]
 * @returns {Match[]}
 */
export const findCapabilities = (task, capabilities = CAPABILITIES) => {
  const byId = capabilities.find(({ id }) => id === task.trim());
  if (byId) return [{ capability: byId, score: 1, isSure: true }];

  const named = namedEntries(task, capabilities);
  // "Add a navbar" adds no record: the verb belongs to the name.
  const { matches, isKnown } = compareWords(
    named ? withoutLeadIn(task) : task,
    capabilities,
  );
  const [best] = matches;
  const related = matches.filter(
    ({ score }) => score >= RELATED && score >= (best?.score ?? 0) * CLOSE,
  );
  if (!named) return related;

  const { owners, isWhole, rest } = named;
  const clear = !isWhole && best?.isSure ? best.capability : null;
  // Clear words decide between the owners of a name, and say more than a
  // part of a name.
  if (clear && (rest || owners.includes(clear))) return related;
  const rank = new Map(
    matches.map(({ capability }, index) => [capability, index]),
  );
  owners.sort((a, b) => (rank.get(a) ?? 0) - (rank.get(b) ?? 0));
  // "A form to upload a file" is called a form, and says what it is for.
  const first = [...(clear ? [clear] : []), ...owners];
  const isSure =
    first.length === 1 &&
    (!rest || (best?.capability === first[0] && isKnown(rest.join(' '))));
  return [
    ...first.map((capability) => ({ capability, score: 1, isSure })),
    ...related.filter(({ capability }) => !first.includes(capability)),
  ];
};

/**
 * What a capability needs that this project does not have, e.g. because its
 * adoption profile left it out. Empty: it can be used here.
 * @param {string} root
 * @param {Capability} capability
 */
export const missingHere = (root, { needs = [], example }) =>
  [...needs, ...(example ? [`${EXAMPLES_DIR}/${example}`] : [])].filter(
    (file) => !fs.existsSync(path.join(root, file)),
  );

/**
 * The curated commands add pages for signed-in people; a website has none.
 * @param {string} root @param {string} command
 */
const commandHere = (root, command) =>
  fs.existsSync(path.join(root, 'src/views/user/index.tsx'))
    ? command
    : command.replace('--group user', '--group public');

/**
 * A capability as this project has it: files that exist, commands for its
 * groups of pages, the example's code.
 * @param {string} root
 * @param {Capability} capability
 */
export const describeCapability = (root, capability) => {
  const { id, kind, task, example } = capability;
  const file = example && `${EXAMPLES_DIR}/${example}`;
  return {
    id,
    kind,
    task,
    imports: (capability.use ?? []).map((entry) => {
      const [module = '', name = ''] = entry.split('#');
      return `import { ${name} } from '${module}';`;
    }),
    commands: (capability.commands ?? []).map((c) => commandHere(root, c)),
    edit: capability.edit ?? [],
    example: file
      ? { file, code: fs.readFileSync(path.join(root, file), 'utf8') }
      : null,
    seen: (capability.seen ?? []).filter((at) =>
      fs.existsSync(path.join(root, at)),
    ),
    handles: capability.handles ?? [],
    decide: capability.decide ?? [],
    test: capability.test ?? null,
    not: capability.not ?? null,
    docs: capability.docs ?? null,
  };
};
