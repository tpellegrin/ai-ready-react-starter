// @ts-check
/** What the generators share: reading the project, names and messages. */
import fs from 'node:fs';
import path from 'node:path';

import ts from 'typescript';

import { KEBAB, refuse, toKebab } from '../lib/generator.mjs';
import { PATHS_FILE, readRoutePaths } from '../lib/routes.mjs';

/**
 * @typedef {{
 *   entity?: string | undefined,
 *   pattern?: string | undefined,
 *   delete?: boolean | undefined,
 *   parent?: string | undefined,
 *   feature?: string | undefined,
 *   entry?: string | undefined,
 *   group?: string | undefined,
 *   path?: string | undefined,
 *   steps?: string | undefined,
 *   label?: string[] | undefined,
 *   logic?: boolean | undefined,
 *   nav?: boolean | undefined,
 *   eager?: boolean | undefined,
 * }} Options
 * @typedef {{ root: string, name: string, options: Options }} Context
 * @typedef {import('../lib/generator.mjs').Plan} Plan
 */

export const TEMPLATES = 'scripts/templates';

/** Route groups, who opens their pages, and where `--nav` puts a link. */
export const GROUPS = {
  user: {
    who: 'signed-in pages',
    nav: 'src/views/user/common/UserPageLayout/index.tsx',
  },
  public: {
    who: 'pages everyone can open, before and after signing in',
    nav: 'src/views/public/common/PublicPageLayout/index.tsx',
  },
  guest: { who: 'pages only for signed-out visitors, such as sign-up' },
};

/** @param {string} group @returns {group is keyof typeof GROUPS} */
const isRouteGroup = (group) => group in GROUPS;

/** The groups this product has (docs/adoption.md#profiles). @param {string} root */
const routeGroups = (root) =>
  Object.keys(GROUPS)
    .filter(isRouteGroup)
    .filter((group) => exists(root, `src/views/${group}/index.tsx`));

/** `--group`, or a refusal that says which there are. @param {string} root @param {string} [group] */
export const routeGroup = (root, group = '') => {
  if (isRouteGroup(group) && exists(root, `src/views/${group}/index.tsx`)) {
    return group;
  }
  const choices = routeGroups(root).map(
    (name) => `"${name}" (${GROUPS[name].who})`,
  );
  return refuse(
    'usage',
    isRouteGroup(group)
      ? `This product has no ${group} pages (src/views/${group}). Use --group ${choices.join(' or ')}.`
      : `--group must be ${choices.join(' or ')}.${exists(root, 'src/views/onboarding') ? ' Onboarding has its own group: edit src/views/onboarding.' : ''}`,
  );
};

/** "AccountSettings" / "account-settings" → "Account settings" */
export const humanize = (/** @type {string} */ value) => {
  const words = toKebab(value).split('-').join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** A generator refuses options it would ignore. @param {Context} context @param {string[]} allowed */
export const onlyOptions = ({ options }, allowed) => {
  const extra = Object.entries(options)
    .filter(([, value]) => value !== undefined)
    .map(([key]) => key)
    .filter((key) => !allowed.includes(key));
  if (extra.length) {
    refuse(
      'usage',
      `This generator does not take --${extra.join(', --')}. See pnpm gen --help.`,
    );
  }
};

/** @param {string} root @param {string} file */
export const read = (root, file) =>
  fs.readFileSync(path.join(root, file), 'utf8');

/** @param {string} root @param {string} file */
export const exists = (root, file) => fs.existsSync(path.join(root, file));

/** Every declared page path. @param {string} root */
export const declaredPaths = (root) => readRoutePaths(read(root, PATHS_FILE));

/**
 * `--label pt-BR=Faturas` (repeatable): the thing's name in other languages.
 * @param {string} root
 * @param {string[] | undefined} given
 * @returns {Record<string, string>}
 */
export const labelsOf = (root, given = []) =>
  Object.fromEntries(
    given.map((entry) => {
      const [locale = '', ...text] = entry.split('=');
      const label = text.join('=').trim();
      if (!label || !exists(root, `src/i18n/locales/${locale}.json`)) {
        refuse(
          'usage',
          `Invalid --label "${entry}". Write <locale>=<text> with a locale of src/i18n/locales, e.g. --label pt-BR=Faturas.`,
        );
      }
      return [locale, label];
    }),
  );

/**
 * Shared components (folder with an index) anywhere under src/components.
 * @param {string} root
 * @returns {Map<string, string>} name → folder
 */
export const sharedComponents = (root) => {
  /** @type {Map<string, string>} */
  const found = new Map();
  /** @param {string} dir */
  const visit = (dir) => {
    for (const entry of fs.readdirSync(path.join(root, dir), {
      withFileTypes: true,
    })) {
      if (!entry.isDirectory()) continue;
      const child = `${dir}/${entry.name}`;
      if (
        ['index.tsx', 'index.ts'].some((f) => exists(root, `${child}/${f}`))
      ) {
        found.set(entry.name, child);
      }
      visit(child);
    }
  };
  visit('src/components');
  return found;
};

/** What a feature's public API exports by name. @param {string} root @param {string} feature @returns {string[]} */
export const featureExports = (root, feature) => {
  if (!KEBAB.test(feature)) {
    refuse('usage', `Invalid --feature "${feature}". Use its folder name.`);
  }
  const index = `src/features/${feature}/index.ts`;
  if (!exists(root, index)) {
    refuse(
      'feature',
      `src/features/${feature} does not exist. Create it first: pnpm gen feature ${feature}`,
    );
  }
  return ts
    .createSourceFile(index, read(root, index), ts.ScriptTarget.Latest, true)
    .statements.flatMap((statement) =>
      ts.isExportDeclaration(statement) &&
      !statement.isTypeOnly &&
      statement.exportClause &&
      ts.isNamedExports(statement.exportClause)
        ? statement.exportClause.elements
            .filter((element) => !element.isTypeOnly)
            .map((element) => element.name.text)
        : [],
    );
};
