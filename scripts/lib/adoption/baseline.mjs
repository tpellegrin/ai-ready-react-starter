// @ts-check
/**
 * The ownership proof behind `pnpm adopt`: starter.baseline.json lists what
 * each removable group contains — files, marker regions, translations and
 * package scripts — as content fingerprints. Adoption removes only what
 * matches; anything else is the project's own work and stops the run
 * (scripts/lib/adoption/plan.mjs).
 *
 * It is data in the repository, so it works without git (archives), with a
 * template's new history, and for staged adoption: content that contains
 * regions of another group is listed in every state that group can leave it
 * in. `released` keeps the previous releases' fingerprints, so a project
 * adopted from one of them can still remove its unchanged groups after
 * taking newer scripts.
 *
 * `pnpm adopt:baseline` writes the file; `pnpm validate` fails in the
 * starter while it is out of date (scripts/adoption-baseline.mjs).
 */
import fs from 'node:fs';
import path from 'node:path';

import { z } from 'zod';

import { listProjectFiles, parseJson } from '../files.mjs';

import { fingerprint } from './fingerprint.mjs';
import {
  flattenRegions,
  parseRegions,
  regionContent,
  resolveRegions,
} from './markers.mjs';

export const BASELINE_FILE = 'starter.baseline.json';
export const LOCALES_DIR = 'src/i18n/locales';
/** Generated from en-US.json, so it is never owned or edited by hand. */
export const PSEUDO_LOCALE = 'pseudo.json';

const TEXT_FILE =
  /\.(?:[cm]?[jt]sx?|json|ya?ml|html|css|md)$|(?:^|\/)\.env(?:\.[\w.-]+)?$/;
/** These modules and their tests quote markers. */
const QUOTES_MARKERS = /^scripts\/lib\/adoption\//;

/** Whether a project file can hold marker regions. @param {string} file */
export const canHaveRegions = (file) =>
  TEXT_FILE.test(file) && !QUOTES_MARKERS.test(file);
/** @param {string} file */
export const isMarkdown = (file) => file.endsWith('.md');
/** @param {string} file @param {string} target */
export const isInside = (file, target) =>
  file === target || file.startsWith(`${target}/`);

const prints = z.array(z.string().regex(/^[0-9a-f]{16}$/)).min(1);
const groupBaseline = z.strictObject({
  files: z.record(z.string(), prints),
  regions: z.record(z.string(), prints),
  scripts: z.record(z.string(), prints),
  copy: z.record(z.string(), z.record(z.string(), prints)),
});
const releaseBaseline = z.strictObject({
  version: z.string().min(1),
  groups: z.record(z.string(), groupBaseline),
  /** Files a profile replaces with its own version. */
  replaced: z.record(z.string(), prints).default({}),
});
const baselineSchema = releaseBaseline.extend({
  $comment: z.string(),
  released: z.array(releaseBaseline),
});

/**
 * @typedef {z.infer<typeof groupBaseline>} GroupBaseline
 * @typedef {z.infer<typeof releaseBaseline>} ReleaseBaseline
 * @typedef {z.infer<typeof baselineSchema>} Baseline
 * @typedef {import('../project.mjs').Project} Project
 */

/** @template T @param {Record<string, T>} record @returns {Record<string, T>} */
const sorted = (record) =>
  Object.fromEntries(
    Object.entries(record).sort(([a], [b]) => (a < b ? -1 : 1)),
  );

/** JSON with sorted keys, so reordered translations are still the same. */
const canonical = (/** @type {unknown} */ value) =>
  JSON.stringify(value, (_key, /** @type {unknown} */ child) =>
    child && typeof child === 'object' && !Array.isArray(child)
      ? sorted(/** @type {Record<string, unknown>} */ (child))
      : child,
  );
/** @param {unknown} value */
export const valuePrint = (value) => fingerprint(canonical(value));

/** @param {unknown} object @param {string} key dotted @returns {unknown} */
export const getKey = (object, key) =>
  key
    .split('.')
    .reduce(
      (/** @type {unknown} */ node, part) =>
        node && typeof node === 'object'
          ? /** @type {Record<string, unknown>} */ (node)[part]
          : undefined,
      object,
    );

/** Removes a dotted key; false when it was not there. @param {unknown} object @param {string} key */
export const removeKey = (object, key) => {
  const parts = key.split('.');
  const last = parts.pop() ?? '';
  const parent = parts.length ? getKey(object, parts.join('.')) : object;
  if (!parent || typeof parent !== 'object' || !(last in parent)) return false;
  delete (/** @type {Record<string, unknown>} */ (parent)[last]);
  return true;
};

/**
 * Every combination of one choice per item.
 * @template T
 * @param {T[][]} choices
 * @returns {T[][]}
 */
const combinations = (choices) =>
  choices.reduce(
    (/** @type {T[][]} */ all, options) =>
      all.flatMap((chosen) => options.map((option) => [...chosen, option])),
    [[]],
  );

/**
 * A text in every state the groups inside it can leave it: adoption can be
 * staged, so the regions of other groups may still be there, be removed, or
 * be resolved by a profile.
 * @param {string} text
 * @param {{ markdown: boolean, kept: Set<string>, own?: string | undefined }} options
 *   `kept`: groups a profile can keep (their markers go, their lines stay)
 * @returns {string[]}
 */
const statesOf = (text, { markdown, kept, own }) => {
  const groups = [
    ...new Set(
      flattenRegions(parseRegions(text, { markdown }).regions).map(
        (region) => region.group,
      ),
    ),
  ].filter((group) => group !== own);
  return combinations(
    groups.map((group) => [
      /** @type {import('./markers.mjs').Decision} */ ('leave'),
      /** @type {const} */ ('remove'),
      ...(kept.has(group) ? [/** @type {const} */ ('keep')] : []),
    ]),
  ).map(
    (state) =>
      resolveRegions(text, (group) => state[groups.indexOf(group)] ?? 'leave', {
        markdown,
      }).text,
  );
};

/** @param {string[]} texts */
const printsOf = (texts) => [...new Set(texts.map(fingerprint))].sort();

/**
 * What a region contains, comparable with the baseline.
 * @param {string} text
 * @param {import('./markers.mjs').Region} region
 */
export const regionPrint = (text, region) => {
  const { main, alternative } = regionContent(text, region);
  return fingerprint(`${main}\n${alternative}`);
};

/** @param {string} root @returns {string[]} locale file names, without the generated one */
export const localeFiles = (root) => {
  const dir = path.join(root, LOCALES_DIR);
  return fs.existsSync(dir)
    ? fs
        .readdirSync(dir)
        .filter((file) => file.endsWith('.json') && file !== PSEUDO_LOCALE)
        .sort()
    : [];
};

/**
 * The current content of every group, read from the project at `root`.
 * @param {string} root
 * @param {Project} project
 * @returns {ReleaseBaseline}
 */
export const computeBaseline = (root, project) => {
  const files = listProjectFiles(root);
  const kept = new Set(
    Object.values(project.profiles).flatMap((profile) => profile.keeps),
  );
  const pkg = /** @type {{ scripts?: Record<string, string> }} */ (
    parseJson(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
  );
  const locales = localeFiles(root).map((name) => ({
    name,
    messages: parseJson(
      fs.readFileSync(path.join(root, LOCALES_DIR, name), 'utf8'),
    ),
  }));
  /** @type {Map<string, Array<{ file: string, prints: string[] }>>} */
  const regionsOf = new Map();
  for (const file of files.filter(canHaveRegions)) {
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    if (!text.includes('starter:')) continue;
    const markdown = isMarkdown(file);
    for (const region of flattenRegions(
      parseRegions(text, { markdown }).regions,
    )) {
      const { main, alternative } = regionContent(text, region);
      // Groups nested in the region can already be gone, or resolved.
      const list = regionsOf.get(region.group) ?? [];
      list.push({
        file,
        prints: statesOf(main, { markdown, kept }).map((state) =>
          fingerprint(`${state}\n${alternative}`),
        ),
      });
      regionsOf.set(region.group, list);
    }
  }

  /** @param {string} file @param {string} [own] */
  const filePrints = (file, own) => {
    const content = fs.readFileSync(path.join(root, file));
    if (!canHaveRegions(file) || !content.includes('starter:'))
      return [fingerprint(content)];
    return printsOf(
      statesOf(content.toString(), { markdown: isMarkdown(file), kept, own }),
    );
  };

  /** @type {Record<string, GroupBaseline>} */
  const groups = {};
  for (const [name, group] of Object.entries(project.groups)) {
    /** @type {Record<string, string[]>} */
    const regions = {};
    for (const { file, prints: known } of regionsOf.get(name) ?? []) {
      regions[file] = [...new Set([...(regions[file] ?? []), ...known])].sort();
    }
    groups[name] = {
      files: sorted(
        Object.fromEntries(
          files
            .filter((file) =>
              group.delete.some((target) => isInside(file, target)),
            )
            .map((file) => [file, filePrints(file, name)]),
        ),
      ),
      regions: sorted(regions),
      scripts: sorted(
        Object.fromEntries(
          group.packageScripts
            .filter((script) => pkg.scripts?.[script] !== undefined)
            .map((script) => [script, [valuePrint(pkg.scripts?.[script])]]),
        ),
      ),
      copy: sorted(
        Object.fromEntries(
          group.i18nKeys.map((key) => [
            key,
            sorted(
              Object.fromEntries(
                locales
                  .filter(({ messages }) => getKey(messages, key) !== undefined)
                  .map(({ name: locale, messages }) => [
                    locale,
                    copyPrints(messages, key, name, project),
                  ]),
              ),
            ),
          ]),
        ),
      ),
    };
  }

  const replaced = Object.values(project.profiles)
    .flatMap((profile) => profile.files)
    .flatMap((folder) =>
      files
        .filter((file) => file.startsWith(`${folder}/files/`))
        .map((file) => file.slice(`${folder}/files/`.length)),
    )
    .filter((target) => files.includes(target));
  return {
    version: project.starter.version,
    groups: sorted(groups),
    replaced: sorted(
      Object.fromEntries(replaced.map((file) => [file, filePrints(file)])),
    ),
  };
};

/**
 * A translation subtree, with and without the keys other groups own inside it.
 * @param {unknown} messages
 * @param {string} key
 * @param {string} own
 * @param {Project} project
 */
const copyPrints = (messages, key, own, project) => {
  const nested = Object.entries(project.groups)
    .filter(([name]) => name !== own)
    .map(([, group]) =>
      group.i18nKeys.filter((other) => other.startsWith(`${key}.`)),
    )
    .filter((keys) => keys.length);
  return [
    ...new Set(
      combinations(nested.map((keys) => [[], keys])).map((state) => {
        const copy = structuredClone(messages);
        for (const other of state.flat()) removeKey(copy, other);
        return valuePrint(getKey(copy, key));
      }),
    ),
  ].sort();
};

/** @param {string} root @returns {Baseline | null} null when there is no usable baseline */
export const loadBaseline = (root) => {
  const file = path.join(root, BASELINE_FILE);
  if (!fs.existsSync(file)) return null;
  /** @type {unknown} */
  let json;
  try {
    json = parseJson(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
  const parsed = baselineSchema.safeParse(json);
  return parsed.success ? parsed.data : null;
};

/**
 * Everything any known release contained for a group.
 * @param {Baseline} baseline
 * @param {string} group
 */
export const knownContent = (baseline, group) => {
  const releases = [baseline, ...baseline.released].flatMap((release) => {
    const content = release.groups[group];
    return content ? [content] : [];
  });
  /** @param {(content: GroupBaseline) => string[] | undefined} pick */
  const union = (pick) => new Set(releases.flatMap((r) => pick(r) ?? []));
  return {
    /** @param {string} file */
    file: (file) => union((r) => r.files[file]),
    /** Regions move with refactorings, so the file does not matter. */
    regions: union((r) => Object.values(r.regions).flat()),
    /** @param {string} script */
    script: (script) => union((r) => r.scripts[script]),
    /** @param {string} key @param {string} locale */
    copy: (key, locale) => union((r) => r.copy[key]?.[locale]),
  };
};
