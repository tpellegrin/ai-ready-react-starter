// @ts-check
/**
 * Shared core of `pnpm gen` (scripts/gen.mjs). A generator describes a plan;
 * the core turns it into the exact files that would result, formatted, and
 * collects every reason to refuse. A dry run stops there; a real run applies
 * the same result as one change (everything or nothing, see
 * scripts/lib/adoption/apply.mjs), so what you preview is what you get.
 *
 * - Files are only created, never overwritten (refused if they exist, or
 *   if two of the plan's files are the same path once normalized).
 * - Edits insert code at `starter:gen <name>` markers in the existing
 *   registries (paths.ts, route tables, mock handlers, navigation), or add
 *   an import. A missing marker refuses, or becomes a manual step if the
 *   edit is optional.
 * - Copy is added to every locale. New keys join existing groups, but an
 *   existing text is never replaced, turned into a group, or the reverse.
 *   Texts only the product can translate are copied from en-US and recorded
 *   in src/i18n/pending.json (`pnpm i18n:release` lists them). The
 *   pseudo-locale is regenerated.
 */
import fs from 'node:fs';
import path from 'node:path';

import prettier from 'prettier';
import ts from 'typescript';

import { applyOperations } from './adoption/apply.mjs';
import { resolveRegions } from './adoption/markers.mjs';
import { parseJson } from './files.mjs';
import { flattenMessages, PENDING_FILE, pseudoMessages } from './i18n.mjs';

/**
 * @typedef {{ path: string, content: string }} CreateFile
 * @typedef {{
 *   path: string,
 *   marker: string,
 *   insert: string,
 *   description: string,
 *   imports?: Array<{ name: string, from: string }>,
 *   optional?: string,
 * }} Edit  `insert` goes on the lines above the marker line, `imports` to the
 *          top of the file; `optional` is the manual step to report when the
 *          file or its marker is missing.
 * @typedef {{ messages: Record<string, unknown>, pending: string[] }} LocaleCopy
 *          `pending`: dotted keys whose text is still English
 * @typedef {{
 *   title: string,
 *   creates: CreateFile[],
 *   edits: Edit[],
 *   copy: Record<string, LocaleCopy>,
 *   manual?: string[],
 *   notes?: string[],
 *   next: string[],
 *   verify?: string[],
 * }} Plan  `copy` by locale; locales it does not mention get the en-US text
 * @typedef {{ code: string, message: string, path?: string }} Conflict
 *   codes: usage, name, exists, duplicate, path, export, handler, feature,
 *   copy, marker, format
 */

/** Why a plan cannot be made or applied. Nothing was changed. */
export class PlanError extends Error {
  /** @param {Conflict[]} conflicts */
  constructor(conflicts) {
    super(conflicts.map((conflict) => conflict.message).join('\n'));
    this.conflicts = conflicts;
  }
}

/** @param {string} code @param {string} message @param {string} [file] @returns {never} */
export const refuse = (code, message, file) => {
  throw new PlanError([{ code, message, ...(file ? { path: file } : {}) }]);
};

/** @param {string} value kebab-case → PascalCase */
export const toPascal = (value) =>
  value
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');

/** @param {string} value kebab-case or PascalCase → camelCase */
export const toCamel = (value) => {
  const pascal = toPascal(value);
  return pascal.charAt(0).toLowerCase() + pascal.slice(1);
};

/** @param {string} value PascalCase → kebab-case */
export const toKebab = (value) =>
  value.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

export const KEBAB = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
export const PASCAL = /^[A-Z][a-z0-9]+(?:[A-Z][a-z0-9]*)*$/;

/**
 * Replaces `__token__` placeholders.
 * @param {string} text
 * @param {Record<string, string>} tokens
 */
export const fill = (text, tokens) =>
  Object.entries(tokens).reduce(
    (result, [token, value]) => result.split(token).join(value),
    text,
  );

/** @param {string} dir @returns {string[]} */
export const listFiles = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? listFiles(full) : [full];
  });

/**
 * Template folder → files to create (names and contents filled). Optional
 * parts are `gen:<part>-start|else|end` regions, kept when `parts` has them;
 * a file that is empty without them is not created.
 * @param {string} templateDir
 * @param {string} targetDir  relative to the project root
 * @param {Record<string, string>} tokens
 * @param {{ include?: (relative: string) => boolean, parts?: string[] }} [options]
 * @returns {CreateFile[]}
 */
export const fromTemplate = (
  templateDir,
  targetDir,
  tokens,
  { include = () => true, parts = [] } = {},
) =>
  listFiles(templateDir)
    .map((file) => path.relative(templateDir, file).split(path.sep).join('/'))
    .filter((relative) => !relative.startsWith('messages') && include(relative))
    .map((relative) => {
      const { text, problems } = resolveRegions(
        fs.readFileSync(path.join(templateDir, relative), 'utf8'),
        (part) => (parts.includes(part) ? 'keep' : 'remove'),
        { prefix: 'gen' },
      );
      if (problems.length) {
        throw new Error(
          `${path.join(templateDir, relative)}: ${problems.map((p) => `line ${p.line}: ${p.message}`).join('; ')}`,
        );
      }
      return {
        path: path.posix.join(targetDir, fill(relative, tokens)),
        content: fill(text, tokens),
      };
    })
    .filter((file) => file.content.trim() !== '');

/**
 * Copy from `messages/<locale>.json` files. Template texts that contain a
 * token of `nouns` name the product's own thing: only its English name is
 * known, so other locales need a translation unless `labels` gives one. In
 * a language there is no file for, a label is all that is translated.
 * @param {string} templateDir
 * @param {Record<string, string>} tokens
 * @param {{
 *   nouns?: string[],
 *   labels?: Record<string, string>,
 *   parts?: string[],
 *   at?: string,
 * }} [options]  `at`: dotted key the messages go under
 * @returns {Record<string, LocaleCopy>}
 */
export const copyFromTemplate = (
  templateDir,
  tokens,
  { nouns = [], labels = {}, parts = [], at = '' } = {},
) => {
  const dir = path.join(templateDir, 'messages');
  const known = fs
    .readdirSync(dir)
    .map((file) => path.basename(file, '.json'))
    .sort();
  /** @type {Record<string, LocaleCopy>} */
  const copy = {};
  for (const locale of new Set([...known, ...Object.keys(labels)])) {
    const isKnown = known.includes(locale);
    /** @type {string[]} */
    const pending = [];
    /** @param {unknown} node @param {string} key @returns {unknown} */
    const translate = (node, key) => {
      if (typeof node === 'string') {
        const label = labels[locale];
        const names = nouns.some((noun) => node.includes(noun));
        const isTranslated = isKnown
          ? !names || locale === SOURCE_LOCALE || label !== undefined
          : nouns.includes(node);
        if (!isTranslated) pending.push(key);
        return fill(node, {
          ...tokens,
          ...(label === undefined
            ? {}
            : Object.fromEntries(nouns.map((noun) => [noun, label]))),
        });
      }
      return Object.fromEntries(
        Object.entries(/** @type {Record<string, unknown>} */ (node)).flatMap(
          ([name, child]) => {
            // "delete?write": only with every part named after "?".
            const [own = '', needs] = name.split('?');
            if (needs && !needs.split('+').every((p) => parts.includes(p))) {
              return [];
            }
            const filled = fill(own, tokens);
            return [
              [filled, translate(child, key ? `${key}.${filled}` : filled)],
            ];
          },
        ),
      );
    };
    const prefix = fill(at, tokens);
    const messages = translate(
      parseJson(
        fs.readFileSync(
          path.join(dir, `${isKnown ? locale : SOURCE_LOCALE}.json`),
          'utf8',
        ),
      ),
      prefix,
    );
    copy[locale] = {
      messages: /** @type {Record<string, unknown>} */ (
        prefix
          .split('.')
          .filter(Boolean)
          .reduceRight((child, name) => ({ [name]: child }), messages)
      ),
      pending,
    };
  }
  return copy;
};

/** Several copies in one. @param {Array<Record<string, LocaleCopy>>} copies @returns {Record<string, LocaleCopy>} */
export const joinCopies = (...copies) => {
  /** @type {Record<string, LocaleCopy>} */
  const joined = {};
  for (const copy of copies) {
    for (const [locale, { messages, pending }] of Object.entries(copy)) {
      const target = (joined[locale] ??= { messages: {}, pending: [] });
      mergeCopy(target.messages, structuredClone(messages));
      target.pending.push(...pending);
    }
  }
  return joined;
};

/** @param {unknown} value @returns {value is Record<string, unknown>} */
const isGroup = (value) =>
  !!value && typeof value === 'object' && !Array.isArray(value);

/** @param {unknown} value @param {string} [prefix] @returns {string[]} */
const leafKeys = (value, prefix = '') =>
  isGroup(value)
    ? Object.entries(value).flatMap(([key, child]) =>
        leafKeys(child, prefix ? `${prefix}.${key}` : key),
      )
    : [prefix];

/** @param {string[]} keys */
const listKeys = (keys) =>
  keys.length > 3 ? `${keys.slice(0, 3).join(', ')}, …` : keys.join(', ');

/**
 * Where merging `copy` into `messages` would change an existing
 * translation instead of adding one: a text the plan would replace, a text
 * that would become a group, or a group that would become a text. New keys
 * inside existing groups are compatible and not reported.
 * @param {Record<string, unknown>} messages  a locale (or a group of it)
 * @param {Record<string, unknown>} copy  the plan's copy at the same level
 * @param {string} [prefix]
 * @returns {string[]} one explanation per conflicting key
 */
export const copyConflicts = (messages, copy, prefix = '') =>
  Object.entries(copy).flatMap(([key, value]) => {
    if (!Object.hasOwn(messages, key)) return [];
    const at = prefix ? `${prefix}.${key}` : key;
    const existing = messages[key];
    if (isGroup(existing) && isGroup(value)) {
      return copyConflicts(existing, value, at);
    }
    if (isGroup(value)) {
      return [
        `"${at}" is a text; the plan would turn it into a group (${listKeys(leafKeys(value, at))})`,
      ];
    }
    if (isGroup(existing)) {
      return [
        `"${at}" is a group (${listKeys(leafKeys(existing, at))}); the plan would replace it with a text`,
      ];
    }
    return [`"${at}" already exists; the plan would replace its text`];
  });

/**
 * Files the plan would create more than once: paths that are equal once
 * normalized (`a/./b`, `a//b`) or that differ only in case (the same file
 * on case-insensitive file systems, the macOS and Windows defaults).
 * @param {CreateFile[]} creates
 * @returns {string[][]} each group of colliding paths, as planned
 */
export const duplicateDestinations = (creates) => {
  /** @type {Map<string, string[]>} */
  const byDestination = new Map();
  for (const file of creates) {
    const key = path.posix
      .normalize(file.path.split(path.sep).join('/'))
      .toLowerCase();
    byDestination.set(key, [...(byDestination.get(key) ?? []), file.path]);
  }
  return [...byDestination.values()].filter((paths) => paths.length > 1);
};

/**
 * Merges copy into a locale in place. Check `copyConflicts` first: this
 * overwrites whatever it conflicts with.
 * @param {Record<string, unknown>} target
 * @param {Record<string, unknown>} source
 */
export const mergeCopy = (target, source) => {
  for (const [key, value] of Object.entries(source)) {
    const existing = target[key];
    if (isGroup(value) && isGroup(existing)) {
      mergeCopy(existing, value);
    } else {
      target[key] = value;
    }
  }
};

/**
 * The source with a named import added: to the statement that already
 * imports from that module, or as a new one after the last import of its
 * kind (packages and project modules come before relative ones).
 * @param {string} source
 * @param {{ name: string, from: string }} added
 */
export const addImport = (source, { name, from }) => {
  const file = ts.createSourceFile(
    'file.tsx',
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const imports = file.statements.filter(ts.isImportDeclaration);
  for (const statement of imports) {
    const bindings = statement.importClause?.namedBindings;
    if (
      !ts.isStringLiteral(statement.moduleSpecifier) ||
      statement.moduleSpecifier.text !== from ||
      statement.importClause?.phaseModifier ||
      !bindings ||
      !ts.isNamedImports(bindings)
    ) {
      continue;
    }
    if (bindings.elements.some((element) => element.name.text === name)) {
      return source;
    }
    const at = bindings.elements.at(-1)?.getEnd() ?? bindings.getStart() + 1;
    return `${source.slice(0, at)}, ${name}${source.slice(at)}`;
  }
  const line = `import { ${name} } from '${from}';`;
  const isRelative = (/** @type {string} */ module) => module.startsWith('.');
  const last = imports.findLast(
    ({ moduleSpecifier }) =>
      isRelative(from) ||
      (ts.isStringLiteral(moduleSpecifier) &&
        !isRelative(moduleSpecifier.text)),
  );
  if (last) {
    return `${source.slice(0, last.getEnd())}\n${line}${source.slice(last.getEnd())}`;
  }
  const at = imports[0]?.getStart() ?? 0;
  return `${source.slice(0, at)}${line}\n${source.slice(at)}`;
};

const SOURCE_LOCALE = 'en-US';
const LOCALES_DIR = 'src/i18n/locales';

/** @param {Record<string, unknown>} messages @param {string} key dotted */
const textAt = (messages, key) => flattenMessages(messages).get(key);

/**
 * Everything the plan would change, computed and formatted in memory.
 * @param {string} root
 * @param {Plan} plan
 * @returns {Promise<{
 *   conflicts: Conflict[],
 *   operations: import('./adoption/plan.mjs').Operation[],
 *   applied: Edit[],
 *   manual: string[],
 *   locales: string[],
 *   keys: string[],
 *   pending: Record<string, string[]>,
 * }>}
 */
export const preparePlan = async (root, plan) => {
  const abs = (/** @type {string} */ file) => path.join(root, file);
  const read = (/** @type {string} */ file) =>
    fs.readFileSync(abs(file), 'utf8');
  /** @type {Conflict[]} */
  const conflicts = [];
  /** @type {Map<string, { kind: 'create' | 'edit', content: string, details: string[] }>} */
  const results = new Map();

  // --- Files --------------------------------------------------------------
  for (const paths of duplicateDestinations(plan.creates)) {
    conflicts.push({
      code: 'duplicate',
      message: `${paths.join(' and ')} would be the same file. Two inputs became the same name (case and dashes are not kept); rename one.`,
      ...(paths[0] ? { path: paths[0] } : {}),
    });
  }
  for (const file of plan.creates) {
    if (fs.existsSync(abs(file.path))) {
      conflicts.push({
        code: 'exists',
        message: `${file.path} already exists.`,
        path: file.path,
      });
    }
    results.set(file.path, {
      kind: 'create',
      content: file.content,
      details: [],
    });
  }

  // --- Registrations --------------------------------------------------------
  const manual = [...(plan.manual ?? [])];
  /** @type {Edit[]} */
  const applied = [];
  for (const edit of plan.edits) {
    const current =
      results.get(edit.path)?.content ??
      (fs.existsSync(abs(edit.path)) ? read(edit.path) : null);
    const lines = current?.split('\n') ?? [];
    const index = lines.findIndex((line) => line.includes(edit.marker));
    if (current === null || index === -1) {
      if (edit.optional) manual.push(edit.optional);
      else {
        conflicts.push({
          code: 'marker',
          message: `${edit.path}: marker "${edit.marker}" not found, so this cannot be automated: ${edit.description}. Restore the marker (docs/recipes/README.md) and run again.`,
          path: edit.path,
        });
      }
      continue;
    }
    const indent = /^\s*/.exec(lines[index] ?? '')?.[0] ?? '';
    lines.splice(
      index,
      0,
      ...edit.insert
        .split('\n')
        .map((line) => (line ? `${indent}${line}` : line)),
    );
    const content = (edit.imports ?? []).reduce(addImport, lines.join('\n'));
    results.set(edit.path, {
      kind: results.get(edit.path)?.kind ?? 'edit',
      content,
      details: [...(results.get(edit.path)?.details ?? []), edit.description],
    });
    applied.push(edit);
  }

  // --- Copy -----------------------------------------------------------------
  const source = plan.copy[SOURCE_LOCALE]?.messages ?? {};
  const keys = [...flattenMessages(source).keys()];
  /** @type {Record<string, string[]>} */
  const pending = {};
  const locales = fs
    .readdirSync(abs(LOCALES_DIR))
    .filter((file) => file.endsWith('.json') && file !== 'pseudo.json')
    .map((file) => path.basename(file, '.json'))
    .sort();
  if (keys.length) {
    /** @type {Record<string, unknown>} */
    let sourceMessages = {};
    /** @type {Record<string, Record<string, string>>} */
    const ledger = fs.existsSync(abs(PENDING_FILE))
      ? /** @type {import('./i18n.mjs').PendingLedger} */ (
          parseJson(read(PENDING_FILE))
        )
      : {};
    for (const locale of locales) {
      const file = `${LOCALES_DIR}/${locale}.json`;
      const messages = /** @type {Record<string, unknown>} */ (
        parseJson(read(file))
      );
      const planned = plan.copy[locale];
      // A locale the templates do not know gets the English text.
      const copy = structuredClone(planned?.messages ?? source);
      conflicts.push(
        ...copyConflicts(messages, copy).map((conflict) => ({
          code: 'copy',
          message: `${file}: ${conflict}. Generated copy only adds keys: replacing or reshaping one would break the screens that use it. Choose another name (the copy keys come from it).`,
          path: file,
        })),
      );
      mergeCopy(messages, copy);
      if (locale === SOURCE_LOCALE) sourceMessages = messages;
      const copied = planned ? planned.pending : keys;
      if (locale !== SOURCE_LOCALE && copied.length) {
        pending[locale] = copied;
        const entries = (ledger[locale] ??= {});
        for (const key of copied) entries[key] = String(textAt(copy, key));
      }
      results.set(file, {
        kind: 'edit',
        content: JSON.stringify(messages, null, 2),
        details: [`${keys.length} texts`],
      });
    }
    results.set(`${LOCALES_DIR}/pseudo.json`, {
      kind: fs.existsSync(abs(`${LOCALES_DIR}/pseudo.json`))
        ? 'edit'
        : 'create',
      content: JSON.stringify(pseudoMessages(sourceMessages), null, 2),
      details: ['regenerated'],
    });
    if (Object.keys(pending).length) {
      results.set(PENDING_FILE, {
        kind: fs.existsSync(abs(PENDING_FILE)) ? 'edit' : 'create',
        content: JSON.stringify(ledger, null, 2),
        details: ['texts to translate'],
      });
    }
  }

  // --- Format: what is written is what a formatter leaves alone ---------------
  /** @type {import('./adoption/plan.mjs').Operation[]} */
  const operations = [];
  if (!conflicts.length) {
    const config = await prettier.resolveConfig(abs('package.json'));
    for (const [file, { kind, content, details }] of results) {
      try {
        operations.push({
          kind,
          path: file,
          details,
          content: await prettier.format(content, {
            ...config,
            filepath: abs(file),
          }),
        });
      } catch (error) {
        conflicts.push({
          code: 'format',
          message: `${file} would not be valid code: ${error instanceof Error ? (error.message.split('\n')[0] ?? '') : String(error)}`,
          path: file,
        });
      }
    }
  }
  return { conflicts, operations, applied, manual, locales, keys, pending };
};

/**
 * The machine-readable plan of `--json`. Fields may be added; existing ones
 * keep their meaning while `version` is 1.
 * @typedef {{
 *   version: 1,
 *   status: 'ready' | 'applied' | 'refused' | 'failed',
 *   title: string | null,
 *   creates: string[],
 *   edits: Array<{ path: string, marker: string, change: string }>,
 *   copy: { keys: string[], locales: string[], pending: Record<string, string[]> },
 *   conflicts: Conflict[],
 *   manual: string[],
 *   notes: string[],
 *   next: string[],
 *   verify: string[],
 * }} PlanReport
 *   ready: a dry run that a real run would apply as listed;
 *   refused: see conflicts, nothing changed; failed: see conflicts, a write
 *   failed and was undone
 */

/** @param {Partial<PlanReport> & Pick<PlanReport, 'status'>} report @returns {PlanReport} */
export const planReport = (report) => ({
  version: 1,
  title: null,
  creates: [],
  edits: [],
  copy: { keys: [], locales: [], pending: {} },
  conflicts: [],
  manual: [],
  notes: [],
  next: [],
  verify: [],
  ...report,
});

/**
 * Prepares the plan and, unless it is a dry run, applies it.
 * @param {string} root
 * @param {Plan} plan
 * @param {{ dryRun: boolean }} options
 * @returns {Promise<PlanReport>}
 */
export const runPlan = async (root, plan, { dryRun }) => {
  const prepared = await preparePlan(root, plan);
  const about = {
    title: plan.title,
    creates: plan.creates.map((file) => file.path),
    edits: prepared.applied.map(({ path: file, marker, description }) => ({
      path: file,
      marker,
      change: description,
    })),
    copy: {
      keys: prepared.keys,
      locales: prepared.keys.length ? prepared.locales : [],
      pending: prepared.pending,
    },
    manual: prepared.manual,
    notes: plan.notes ?? [],
    next: plan.next,
    verify: plan.verify ?? ['pnpm validate'],
  };
  if (prepared.conflicts.length) {
    return planReport({
      ...about,
      status: 'refused',
      conflicts: prepared.conflicts,
    });
  }
  if (dryRun) return planReport({ ...about, status: 'ready' });
  try {
    applyOperations(root, prepared.operations);
  } catch (error) {
    return planReport({
      ...about,
      status: 'failed',
      conflicts: [
        {
          code: 'write',
          message: error instanceof Error ? error.message : String(error),
        },
      ],
    });
  }
  return planReport({ ...about, status: 'applied' });
};
