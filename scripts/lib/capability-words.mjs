// @ts-check
/**
 * What a sentence is about, as words that can be compared: without grammar,
 * endings and spelling, one word for each meaning
 * (scripts/lib/capabilities.mjs).
 */
import { REWRITES, SYNONYMS } from '../catalog/capabilities.mjs';

/**
 * Words that do not tell one task from another: grammar, and the verbs and
 * numbers people put around what they mean.
 */
const STOP_WORDS = new Set(
  `a about above after all also am an and any app are as at be because been
  before below beside but by can could do does each else every everyone
  everybody for from get give go had has have he her here him his how i if in
  into is it its just let like make me more most must my need new no nobody not
  now of off on once one only onto or other our out over own page people per person
  please put same screen see set she should so some somebody someone something
  still such than that the their them then there these they thing this those to
  too under until up us very want was way we were what when where whether
  which while who whom whose why will with within without would you your
  allow appear become begin bring build call come develop display enable happen
  help implement keep left look provide run say show start stay support take
  think try turn use view work
  different expect good great kind long next nice own simple specific
  being does goes few properly correctly main real exist
  two three four five several many first second top bottom side three-dot`
    .split(/\s+/)
    .filter(Boolean),
);

/** Without plural and verb endings. @param {string} word */
export const baseOf = (word) => {
  let base = word;
  if (base.length > 4 && base.endsWith('ies')) base = `${base.slice(0, -3)}y`;
  else if (/\w(?:x|ch|sh|ss)es$/.test(base)) base = base.slice(0, -2);
  else if (base.length > 3 && /[^su]s$/.test(base)) base = base.slice(0, -1);
  const ending = ['able', 'ing', 'ed'].find(
    (end) => base.length > end.length + 2 && base.endsWith(end),
  );
  return ending
    ? base.slice(0, -ending.length).replace(/([^aeiouls])\1$/, '$1')
    : base;
};
/** "saving", "saved" and "save" become one word; good enough to compare. @param {string} word */
const stem = (word) => {
  const base = baseOf(word);
  return base.length > 3 && base.endsWith('e') ? base.slice(0, -1) : base;
};

/** @type {Map<string, string>} */
const canonical = new Map();
for (const group of SYNONYMS) {
  const words = group.split(' ').map(stem);
  for (const word of words) canonical.set(word, words[0] ?? word);
}

/** Lower case, without accents and possessives. @param {string} text */
export const plainOf = (text) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/['’]s?\b/g, '');

/** The words that carry meaning, in the form they are compared in. @param {string} text */
export const wordsOf = (text) => {
  let plain = plainOf(text);
  for (const [pattern, word] of REWRITES) plain = plain.replace(pattern, word);
  return [
    ...new Set(
      plain
        .split(/[^a-z0-9]+/)
        .filter((word) => word.length > 1 && !/^\d+$/.test(word))
        .filter(
          (word) => !STOP_WORDS.has(word) && !STOP_WORDS.has(baseOf(word)),
        )
        .map((word) => canonical.get(stem(word)) ?? stem(word)),
    ),
  ];
};

/**
 * Remembers what a function says about an entry, or about all of them: every
 * search looks at them again.
 * @template {object} Entry @template Value
 * @param {(entry: Entry) => Value} read
 */
export const oncePer = (read) => {
  /** @type {WeakMap<Entry, Value>} */
  const known = new WeakMap();
  return (/** @type {Entry} */ entry) => {
    const value = known.get(entry) ?? read(entry);
    known.set(entry, value);
    return value;
  };
};
