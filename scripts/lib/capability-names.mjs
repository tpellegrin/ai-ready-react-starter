// @ts-check
/**
 * What a question calls the thing it asks for: "how do I add a date-picker
 * component to the form" asks for a "date picker". Names are looked up, not
 * weighed: people who know what a thing is called should get it at once
 * (scripts/lib/capabilities.mjs).
 */
import { baseOf, oncePer, plainOf } from './capability-words.mjs';

/** @typedef {import('./capabilities.mjs').Capability} Capability */

/** What people put around the name of a thing: "how do I add a … component". */
const LEAD_IN =
  /^(?:(?:how (?:do|can|to)|i|we|you|can|could|please|need|want|would|like|to|add|build|create|make|customize|implement|include|insert|use|show|display|render|place|put|have|get|write|set up|a|an|the|some|any|another|our|my|new|own|simple|basic|custom|reusable) )+/;
const LEAD_OUT = /(?: (?:component|widget|element|control))+$/;
/** Here a name ends, and what the thing is for begins. */
const CONNECTORS = new Set(
  `about above after as at before below beside for from if in inside into
  next of on over per so that to under when where which while who with
  without`.split(/\s+/),
);
/** They say little by themselves: "a page with all orders" is a list. */
const VAGUE = new Set(
  `page field button bar route list section area message request report card
  session tag column role permission support setup system`.split(/\s+/),
);
/** Parts of names that go by several words. @type {Record<string, string>} */
const PARTS = {
  screen: 'page',
  view: 'page',
  modal: 'dialog',
  popup: 'dialog',
  popover: 'dialog',
  input: 'field',
  selector: 'picker',
  dropdown: 'picker',
  switcher: 'picker',
  heading: 'title',
  headline: 'title',
  locale: 'language',
  nav: 'navigation',
};

/** @param {readonly string[]} words */
const isVague = ([word = '', ...more]) =>
  !more.length && VAGUE.has(baseOf(PARTS[word] ?? word));

/** "Uploaders", "upload" and "uploading" are one. @param {string} word */
const partOf = (word) => {
  const base = baseOf(PARTS[word] ?? word);
  return baseOf(PARTS[base] ?? base)
    .replace(/(?<=\w{3})[eo]r$/, '')
    .replace(/([^aeiouls])\1$/, '$1');
};
/** @param {readonly string[]} words */
const joined = (words) => words.map(partOf).join('');

/** What a text asks for, without "how do I add a …". @param {string} text */
export const withoutLeadIn = (text) =>
  plainOf(text)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(LEAD_IN, '')
    .replace(LEAD_OUT, '');

/**
 * A thing's name, however it is written: "Add a date-picker", "DatePicker"
 * and "date selectors" are one.
 * @param {string} text
 */
export const nameOf = (text) => joined(withoutLeadIn(text).split(' '));

/**
 * The words that may name what a text asks for, the longest first: "a call
 * to action at the end" asks for a "call to action", or for a "call".
 * @param {string} text
 */
const subjectsOf = (text) => {
  const words = withoutLeadIn(text).split(' ');
  const ends = words.flatMap((word, at) =>
    at && CONNECTORS.has(word) ? [at] : [],
  );
  return [words.length, ...ends.reverse()].map((end) => words.slice(0, end));
};
/** "Skeleton loader", not "filter the table". @param {readonly string[]} words */
const isCompound = (words) =>
  words.length < 4 &&
  !words.some((word) =>
    /^(?:an?|the|my|our|your|their|its|all|every|each|this|that|and|or|not?)$/.test(
      word,
    ),
  );

/**
 * The installed building blocks a name consists of: "a radio group" is
 * RadioGroup (`isExact`), "an icon button" is made of Icon and Button.
 * @template {{ name: string, kind: string }} Block
 * @param {string} task
 * @param {readonly Block[]} blocks  from listBlocks
 */
export const namedBlocks = (task, blocks) => {
  const words = withoutLeadIn(task).split(' ').map(baseOf);
  if (words.length > 3 || words.some((word) => CONNECTORS.has(word)))
    return { blocks: [], isExact: false };
  const shared = blocks
    .filter(({ kind }) => kind !== 'feature')
    .map((block) => ({ block, name: baseOf(block.name.toLowerCase()) }));
  const whole = shared.filter(({ name }) => name === words.join(''));
  const parts = shared.filter(({ name }) =>
    words.some((word) => word.length > 3 && name.startsWith(word)),
  );
  return {
    blocks: (whole.length ? whole : parts).map(({ block }) => block),
    isExact: whole.length > 0,
  };
};

const namesOf = oncePer(
  (/** @type {Capability} */ { names = [] }) => new Set(names.map(nameOf)),
);

/**
 * The entries that have the name a text asks for. `rest` are the words around
 * a name that is only a part of what was asked: a "skeleton loader" is some
 * loader, an "autocomplete field" some autocomplete.
 * @param {string} task
 * @param {readonly Capability[]} capabilities
 */
export const namedEntries = (task, capabilities) => {
  /** @param {readonly string[]} words */
  const ownersOf = (words) =>
    capabilities.filter((item) => namesOf(item).has(joined(words)));
  const [whole = [], ...parts] = subjectsOf(task);
  const isWhole = ownersOf(whole).length > 0;
  const exact = isWhole
    ? whole
    : parts.find((words) => !isVague(words) && ownersOf(words).length);
  if (exact) return { owners: ownersOf(exact), isWhole, rest: null };

  const compound = parts.at(-1) ?? whole;
  if (!isCompound(compound)) return null;
  const found = compound
    .slice(1)
    .flatMap((_, at) => {
      const start = compound.slice(0, -at - 1);
      const end = compound.slice(-at - 1);
      return [
        { name: compound.slice(at + 1), rest: compound.slice(0, at + 1) },
        // The end says what a thing is, unless it says nothing.
        ...(isVague(end) ? [{ name: start, rest: end }] : []),
      ];
    })
    .find(({ name }) => !isVague(name) && ownersOf(name).length);
  return found
    ? { owners: ownersOf(found.name), isWhole, rest: found.rest }
    : null;
};
