// @ts-check
/**
 * What this repository is, read from validated metadata: the starter itself
 * or a product adopted from it, and the product's profile. The only reader of
 * starter.manifest.json: `pnpm adopt`, `pnpm verify`, `pnpm docs:check`, the
 * generators, the catalog and the adoption check all ask here, so none of
 * them can disagree. A malformed manifest throws a ManifestError that lists
 * every problem; nothing falls back to guessing a mode.
 *
 * - `adoption: null` → mode "starter"; a record → mode "product".
 * - Records written before profiles existed (`starterRevision`) are read as
 *   they are; `pnpm adopt --after-update` rewrites them (docs/adoption.md).
 */
import fs from 'node:fs';
import path from 'node:path';

import { z } from 'zod';

export const MANIFEST_FILE = 'starter.manifest.json';
export const PROFILES = /** @type {const} */ ([
  'application',
  'public',
  'mixed',
]);

/**
 * @typedef {(typeof PROFILES)[number]} Profile
 * @typedef {{ commit: string, uncommittedChanges: boolean } | null} ProjectRevision
 * @typedef {{
 *   flag?: string | undefined, description: string, delete: string[],
 *   packageScripts: string[], i18nKeys: string[],
 * }} Group
 * @typedef {{
 *   description: string, removes: string[], keeps: string[],
 *   files: string[],
 * }} ProfileDefinition  `files`: folders with what the profile adds
 * @typedef {{
 *   date: string, profile: Profile, removed: string[],
 *   starter: { version: string | null, commit: string | null },
 *   project: ProjectRevision,
 * }} Adoption
 * @typedef {{
 *   mode: 'starter' | 'product', profile: Profile, removed: string[],
 *   adoption: Adoption | null, outdatedRecord: boolean,
 *   starter: { name: string, source: string, version: string },
 *   groups: Record<string, Group>,
 *   profiles: Partial<Record<Profile, ProfileDefinition>>,
 *   raw: Record<string, unknown>,
 * }} Project
 */

/**
 * A normalized path below the project root: no absolute paths, `..`, `.`,
 * empty segments or backslashes, and never git data or installed packages.
 * @param {string} value
 */
export const isProjectPath = (value) => {
  if (!value || value.includes('\\') || value.includes('\0')) return false;
  if (path.posix.isAbsolute(value) || /^[a-zA-Z]:/.test(value)) return false;
  const segments = value.split('/');
  return (
    segments.every(
      (segment) => segment && segment !== '.' && segment !== '..',
    ) && !['.git', 'node_modules'].includes(segments[0] ?? '')
  );
};

const projectPath = z.string().refine(isProjectPath, {
  error: (issue) =>
    `${JSON.stringify(issue.input)} is not a path inside the project`,
});
const groupName = z
  .string()
  .regex(/^[a-z]+$/, 'group names are lower-case letters');
const commit = z
  .string()
  .regex(/^[0-9a-f]{7,64}$/, 'must be a git commit hash');
const text = z.string().trim().min(1, 'must not be empty');
const date = z.iso.date('must be a date such as 2026-01-31');
const revision = z
  .object({ commit, uncommittedChanges: z.boolean() })
  .nullable();

const group = z.looseObject({
  flag: z
    .string()
    .regex(/^--remove-[a-z]+$/, 'must look like --remove-demo')
    .optional(),
  description: text,
  delete: z.array(projectPath).default([]),
  packageScripts: z.array(text).default([]),
  i18nKeys: z.array(z.string().regex(/^\w+(?:\.\w+)*$/)).default([]),
});
const profileDefinition = z.looseObject({
  description: text,
  removes: z.array(groupName).default([]),
  keeps: z.array(groupName).default([]),
  files: z.array(projectPath).default([]),
});
const adoption = z.object({
  date,
  profile: z.enum(PROFILES),
  removed: z.array(groupName),
  starter: z.object({ version: text.nullable(), commit: commit.nullable() }),
  project: revision,
});
/** The record written before profiles and release identity existed. */
const oldAdoption = z.object({
  removed: z.array(groupName),
  date,
  starterRevision: revision.optional(),
});
const manifestSchema = z.looseObject({
  starter: z.looseObject({ name: text, source: z.url(), version: text }),
  groups: z.record(groupName, group),
  profiles: z.partialRecord(z.enum(PROFILES), profileDefinition).default({}),
  adoption: z.unknown(),
});

export class ManifestError extends Error {
  /** @param {string[]} problems */
  constructor(problems) {
    super(
      [
        `${MANIFEST_FILE} is not valid, so it is unknown whether this is the starter or a product:`,
        ...problems.map((problem) => `  - ${problem}`),
        'Restore it from git (or from the starter, keeping your "adoption" record). See docs/adoption.md.',
      ].join('\n'),
    );
    this.name = 'ManifestError';
    this.problems = problems;
  }
}

/** @param {z.core.$ZodIssue[]} issues @param {string} [prefix] */
const describeIssues = (issues, prefix = '') =>
  issues.map((issue) => {
    const at = [prefix, ...issue.path.map(String)].filter(Boolean).join('.');
    return `${at || 'manifest'}: ${issue.message}`;
  });

/**
 * Parses manifest text into the project it describes.
 * @param {string} source
 * @returns {Project}
 */
export const parseManifest = (source) => {
  /** @type {unknown} */
  let json;
  try {
    json = JSON.parse(source);
  } catch (error) {
    throw new ManifestError([
      `not JSON: ${error instanceof Error ? error.message : String(error)}`,
    ]);
  }
  if (!json || typeof json !== 'object' || !('adoption' in json)) {
    throw new ManifestError([
      'adoption: is missing (null in the starter, a record in a product)',
    ]);
  }
  const raw = /** @type {Record<string, unknown>} */ (json);
  const parsed = manifestSchema.safeParse(json);
  if (!parsed.success) {
    throw new ManifestError(describeIssues(parsed.error.issues));
  }
  const manifest = parsed.data;

  const problems = Object.entries(manifest.profiles).flatMap(
    ([name, definition]) =>
      [...definition.removes, ...definition.keeps]
        .filter((item) => !(item in manifest.groups))
        .map((item) => `profiles.${name}: unknown group "${item}"`),
  );
  const shared = {
    starter: manifest.starter,
    groups: manifest.groups,
    profiles: manifest.profiles,
    raw,
  };
  if (manifest.adoption === null) {
    if (problems.length) throw new ManifestError(problems);
    return {
      mode: 'starter',
      profile: 'application',
      removed: [],
      adoption: null,
      outdatedRecord: false,
      ...shared,
    };
  }

  // Which record it is decides which schema explains what is wrong with it.
  const record = /** @type {Record<string, unknown>} */ (
    typeof manifest.adoption === 'object' ? manifest.adoption : {}
  );
  const outdatedRecord = !('starter' in record) && !('profile' in record);
  /** @type {Adoption | null} */
  let current = null;
  if (outdatedRecord) {
    const old = oldAdoption.safeParse(manifest.adoption);
    if (old.success) {
      current = {
        date: old.data.date,
        profile: 'application',
        removed: old.data.removed,
        // It named no release (the manifest's can be a newer one by now), and
        // called the project's HEAD the starter's commit, which is only true
        // for clones. So neither is known.
        starter: { version: null, commit: null },
        project: old.data.starterRevision ?? null,
      };
    } else problems.push(...describeIssues(old.error.issues, 'adoption'));
  } else {
    const result = adoption.safeParse(manifest.adoption);
    if (result.success) current = result.data;
    else problems.push(...describeIssues(result.error.issues, 'adoption'));
  }
  for (const name of current?.removed ?? []) {
    if (!(name in manifest.groups)) {
      problems.push(`adoption.removed: unknown group "${name}"`);
    }
  }
  if (problems.length || !current) throw new ManifestError(problems);
  return {
    mode: 'product',
    profile: current.profile,
    removed: current.removed,
    adoption: current,
    outdatedRecord,
    ...shared,
  };
};

/**
 * The project at `root`. Throws a ManifestError when it cannot be trusted.
 * @param {string} root
 * @returns {Project}
 */
export const loadProject = (root) => {
  const file = path.join(root, MANIFEST_FILE);
  if (!fs.existsSync(file)) throw new ManifestError(['the file is missing']);
  return parseManifest(fs.readFileSync(file, 'utf8'));
};

/**
 * `loadProject` for command-line scripts: prints the problems and exits with
 * 2 (a setup problem, not a failed check).
 * @param {string} root
 * @param {string} label  the command, e.g. "verify"
 * @returns {Project}
 */
export const loadProjectOrExit = (root, label) => {
  try {
    return loadProject(root);
  } catch (error) {
    if (!(error instanceof ManifestError)) throw error;
    console.error(`[${label}] ${error.message}`);
    process.exit(2);
  }
};
