// @ts-check
/**
 * Plans an adoption without touching the project: which groups are still
 * pending, exactly what goes, what every changed file will contain
 * (formatted), and every reason to refuse. `pnpm adopt --dry-run` prints
 * this plan and `pnpm adopt` applies the same object (apply.mjs), so a
 * preview cannot differ from the run.
 *
 * Rules:
 * - Only pending groups count. A group the manifest records as removed is
 *   done: files with the same names belong to the product.
 * - Only content that matches starter.baseline.json is removed (baseline.mjs).
 *   Files, regions, translations or scripts somebody added or changed are
 *   conflicts, including untracked and ignored files inside target folders.
 * - One conflict refuses the whole plan.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import prettier from 'prettier';
import ts from 'typescript';

import { listProjectFiles } from '../files.mjs';
import { copyConflicts, mergeCopy } from '../generator.mjs';
import { flattenMessages, pseudoMessages } from '../i18n.mjs';
import { isProjectPath, loadProject, MANIFEST_FILE } from '../project.mjs';

import {
  BASELINE_FILE,
  canHaveRegions,
  getKey,
  isMarkdown,
  knownContent,
  loadBaseline,
  localeFiles,
  LOCALES_DIR,
  PSEUDO_LOCALE,
  regionPrint,
  removeKey,
  valuePrint,
} from './baseline.mjs';
import { fingerprint } from './fingerprint.mjs';
import { flattenRegions, parseRegions, resolveRegions } from './markers.mjs';

/**
 * @typedef {import('../project.mjs').Project} Project
 * @typedef {import('../project.mjs').Profile} Profile
 * @typedef {{
 *   code: 'profile' | 'baseline' | 'path' | 'link' | 'unknown-file' | 'edited-file'
 *     | 'edited-region' | 'edited-copy' | 'edited-script' | 'markers' | 'import'
 *     | 'exists' | 'unreadable',
 *   path: string, line?: number, message: string, fix: string,
 * }} Conflict
 * @typedef {(
 *   | { kind: 'delete', path: string }
 *   | { kind: 'edit' | 'create' | 'replace', path: string, content: string }
 * ) & { details: string[] }} Operation
 * @typedef {{ groups?: string[], profile?: Profile | undefined, afterUpdate?: boolean }} Request
 *   `afterUpdate`: newer starter files were taken into a product; resolve
 *   their markers, take away again what they brought of removed groups, and
 *   bring the record up to date
 * @typedef {{
 *   status: 'ready' | 'nothing' | 'refused',
 *   project: Project, profile: Profile,
 *   pending: string[], already: string[],
 *   operations: Operation[], conflicts: Conflict[],
 * }} Plan
 */

/** Files the operating system drops into folders: nobody's work. */
const DISPOSABLE = new Set(['.DS_Store', 'Thumbs.db', 'desktop.ini']);

/** @param {string} root @param {string[]} args @returns {string | null} */
const git = (root, args) => {
  try {
    return execFileSync('git', args, {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
};

/** @param {string} url */
const repositoryId = (url) =>
  url
    .trim()
    .replace(/^git@([^:]+):/, 'https://$1/')
    .replace(/^ssh:\/\/git@/, 'https://')
    .replace(/\.git$/, '')
    .replace(/\/+$/, '')
    .toLowerCase();

/**
 * What git can prove about where the project comes from.
 *
 * - `project`: the project's own commit now, null without git. In a
 *   repository made from a template it is the template's first commit, so it
 *   is never presented as the starter's.
 * - `starterCommit`: the newest commit shared with the starter's repository,
 *   only when a remote points at it and its history is available.
 *
 * @param {string} root
 * @param {string} source  the starter's repository URL
 */
export const readProvenance = (root, source) => {
  const head = git(root, ['rev-parse', 'HEAD']);
  // An archive unpacked inside some other repository is not that repository.
  if (!head || !git(root, ['ls-files', MANIFEST_FILE])) {
    return { project: null, starterCommit: null };
  }
  const remote = (git(root, ['remote']) ?? '')
    .split('\n')
    .filter(Boolean)
    .find((name) => {
      const url = git(root, ['remote', 'get-url', name]);
      return url !== null && repositoryId(url) === repositoryId(source);
    });
  const branches = remote
    ? (
        git(root, [
          'for-each-ref',
          '--format=%(refname)',
          `refs/remotes/${remote}`,
        ]) ?? ''
      )
        .split('\n')
        .filter((ref) => ref && !ref.endsWith('/HEAD'))
    : [];
  const shared = branches.flatMap((ref) => {
    const base = git(root, ['merge-base', 'HEAD', ref]);
    return base ? [base] : [];
  });
  const starterCommit = shared.length
    ? (git(root, [
        'rev-list',
        '--no-walk=sorted',
        '--max-count=1',
        ...new Set(shared),
      ]) ?? null)
    : null;
  return {
    project: {
      commit: head,
      uncommittedChanges: !!git(root, ['status', '--porcelain', '--', '.']),
    },
    starterCommit,
  };
};

/**
 * @param {{ root: string, request: Request, today?: string }} input
 * @returns {Promise<Plan>}
 */
export const planAdoption = async ({
  root,
  request,
  today = new Date().toISOString().slice(0, 10),
}) => {
  const project = loadProject(root);
  const first = project.mode === 'starter';
  const profile = first ? (request.profile ?? 'application') : project.profile;
  /** @type {Conflict[]} */
  const conflicts = [];
  /** @param {Partial<Plan>} [rest] @returns {Plan} */
  const result = (rest) => ({
    status: conflicts.length ? 'refused' : 'ready',
    project,
    profile,
    pending: [],
    already: [],
    operations: [],
    conflicts,
    ...rest,
  });

  if (!first && request.profile && request.profile !== project.profile) {
    conflicts.push({
      code: 'profile',
      path: MANIFEST_FILE,
      message: `this project was adopted with the "${project.profile}" profile on ${project.adoption?.date ?? 'an unknown date'}; switching it to "${request.profile}" would remove or replace code your product may already use`,
      fix: 'Changing the profile of a product is a migration: follow docs/adoption.md#changing-the-profile-later.',
    });
    return result();
  }
  const definition = project.profiles[profile];
  if (first && request.profile && !definition) {
    conflicts.push({
      code: 'profile',
      path: MANIFEST_FILE,
      message: `the manifest does not define the "${profile}" profile`,
      fix: 'Take the current starter.manifest.json from the starter.',
    });
    return result();
  }

  // --- What is still pending ---------------------------------------------
  const asked = [
    ...new Set([
      ...(request.groups ?? []),
      ...(first ? (definition?.removes ?? []) : []),
    ]),
  ];
  const already = asked.filter((group) => project.removed.includes(group));
  const wanted = asked.filter((group) => !project.removed.includes(group));
  // Groups without a flag (checks only the starter can run) go with the
  // first adoption; a repeated request never brings them up again.
  const automatic = Object.keys(project.groups).filter(
    (name) =>
      !project.groups[name]?.flag &&
      !project.removed.includes(name) &&
      !wanted.includes(name) &&
      !Object.values(project.profiles).some((p) =>
        [...p.removes, ...p.keeps].includes(name),
      ),
  );
  const updating = !first && !!request.afterUpdate;
  const starting = first && (wanted.length > 0 || !!request.profile);
  const pending =
    wanted.length || starting || updating ? [...wanted, ...automatic] : [];
  if (!starting && !updating && !pending.length) {
    return result({ status: 'nothing', already });
  }

  /** Groups whose markers this run resolves, keeping their lines. */
  const resolved = new Set(first || updating ? (definition?.keeps ?? []) : []);
  /**
   * Groups whose content goes. An update can bring back parts of a removed
   * one. By then its names can be the product's own, so unlike a pending
   * group it never leads to a refusal: what is not provably the starter's
   * stays (`isReturned`).
   */
  const removing = new Set([...pending, ...(updating ? project.removed : [])]);
  /** @param {string} group */
  const isReturned = (group) => !pending.includes(group);

  // --- Ownership proof ----------------------------------------------------
  const baseline = loadBaseline(root);
  if (!baseline) {
    conflicts.push({
      code: 'baseline',
      path: BASELINE_FILE,
      message:
        'is missing or unreadable, so nothing proves which code is the starter’s',
      fix: 'Restore the file from the starter release this project comes from.',
    });
    return result({ pending, already });
  }
  /** @type {Map<string, ReturnType<typeof knownContent>>} */
  const known = new Map();
  /** @param {string} group */
  const contentOf = (group) => {
    const content = known.get(group) ?? knownContent(baseline, group);
    known.set(group, content);
    return content;
  };

  const abs = (/** @type {string} */ file) => path.join(root, file);
  /** First symbolic link on the way to a project path, or null. @param {string} file */
  const linkIn = (file) => {
    let current = '';
    for (const segment of file.split('/')) {
      current = current ? `${current}/${segment}` : segment;
      const stat = fs.lstatSync(abs(current), { throwIfNoEntry: false });
      if (!stat) return null;
      if (stat.isSymbolicLink()) return current;
    }
    return null;
  };

  // --- Files the groups own -------------------------------------------------
  /** @type {Map<string, string[]>} path → groups */
  const deletions = new Map();
  /** Every entry on disk under a target, ignored and untracked ones too. @param {string} target @returns {string[]} */
  const entriesUnder = (target) => {
    const stat = fs.lstatSync(abs(target), { throwIfNoEntry: false });
    if (!stat) return [];
    if (!stat.isDirectory()) return [target];
    return fs
      .readdirSync(abs(target))
      .flatMap((name) => entriesUnder(`${target}/${name}`));
  };
  /** @param {string} group @param {string} file */
  const isUnchanged = (group, file) =>
    !fs.lstatSync(abs(file)).isSymbolicLink() &&
    (contentOf(group)
      .file(file)
      .has(fingerprint(fs.readFileSync(abs(file)))) ||
      DISPOSABLE.has(path.posix.basename(file)));
  for (const group of removing) {
    for (const target of project.groups[group]?.delete ?? []) {
      if (!isProjectPath(target)) continue; // the manifest schema refuses it
      const link = linkIn(target);
      if (isReturned(group)) {
        const files = link ? [] : entriesUnder(target);
        // One file of the product's makes the whole place the product's.
        if (!files.every((file) => isUnchanged(group, file))) continue;
        for (const file of files) {
          deletions.set(file, [...(deletions.get(file) ?? []), group]);
        }
        continue;
      }
      if (link) {
        conflicts.push({
          code: 'link',
          path: link,
          message: `is a symbolic link on the way to ${target}, which belongs to the "${group}" group; removing through it could reach outside the project`,
          fix: 'Replace the link with a real folder or remove it, then run the command again.',
        });
        continue;
      }
      for (const file of entriesUnder(target)) {
        const stat = fs.lstatSync(abs(file));
        if (stat.isSymbolicLink()) {
          conflicts.push({
            code: 'link',
            path: file,
            message: `is a symbolic link inside ${target}`,
            fix: 'Remove the link (the starter ships none), then run the command again.',
          });
          continue;
        }
        const owners = deletions.get(file);
        const prints = contentOf(group).file(file);
        if (prints.has(fingerprint(fs.readFileSync(abs(file))))) {
          if (owners) owners.push(group);
          else deletions.set(file, [group]);
        } else if (DISPOSABLE.has(path.posix.basename(file))) {
          deletions.set(file, [group]);
        } else if (prints.size) {
          conflicts.push({
            code: 'edited-file',
            path: file,
            message: `was changed since the starter shipped it, and the "${group}" group would delete it`,
            fix: 'Move what you need into your own code, then delete this file (or restore the starter’s version) and run the command again.',
          });
        } else {
          conflicts.push({
            code: 'unknown-file',
            path: file,
            message: `is not part of the starter, but sits inside ${target}, which the "${group}" group removes`,
            fix: 'Move it outside that folder (or delete it), then run the command again.',
          });
        }
      }
    }
  }

  // --- Regions in shared files ----------------------------------------------
  const projectFiles = listProjectFiles(root);
  /** @type {Map<string, { content: string, details: string[], kind: 'edit' | 'create' | 'replace' }>} */
  const writes = new Map();
  for (const file of projectFiles) {
    if (deletions.has(file) || !canHaveRegions(file)) continue;
    const link = linkIn(file);
    const text = link ? '' : fs.readFileSync(abs(file), 'utf8');
    if (!text.includes('starter:')) continue;
    const markdown = isMarkdown(file);
    const { regions, problems } = parseRegions(text, { markdown });
    /** @param {import('./markers.mjs').Region[]} list @returns {import('./markers.mjs').Region[]} */
    const removed = (list) =>
      list.flatMap((region) =>
        removing.has(region.group) ? [region] : removed(region.children),
      );
    for (const region of flattenRegions(regions)) {
      if (region.group in project.groups) continue;
      problems.push({
        line: region.start + 1,
        message: `unknown marker group "${region.group}" (starter.manifest.json › groups)`,
      });
    }
    const resolution = resolveRegions(
      text,
      (group) =>
        removing.has(group) ? 'remove' : resolved.has(group) ? 'keep' : 'leave',
      { markdown },
    );
    for (const problem of problems.length ? problems : resolution.problems) {
      conflicts.push({
        code: 'markers',
        path: file,
        line: problem.line,
        message: problem.message,
        fix: 'Repair the starter: markers so that every start has one end, then run the command again.',
      });
    }
    if (problems.length || resolution.problems.length) continue;
    for (const region of removed(regions)) {
      if (contentOf(region.group).regions.has(regionPrint(text, region)))
        continue;
      conflicts.push({
        code: 'edited-region',
        path: file,
        line: region.start + 1,
        message: `the "${region.group}" region (lines ${region.start + 1}–${region.end + 1}) was changed since the starter shipped it`,
        fix: updating
          ? 'If the region came with the update, take starter.baseline.json from the same starter version; if the lines are yours, move them outside the markers. Then run the command again.'
          : 'Move your lines outside the starter: markers (or remove the region yourself), then run the command again.',
      });
    }
    if (!resolution.applied.length) continue;
    const count = (/** @type {string} */ decision) =>
      resolution.applied.filter((item) => item.decision === decision).length;
    writes.set(file, {
      kind: 'edit',
      content: resolution.text,
      details: [
        ...(count('remove') ? [`${count('remove')} region(s) removed`] : []),
        ...(count('keep') ? [`${count('keep')} marker pair(s) resolved`] : []),
      ],
    });
  }

  // --- Package scripts --------------------------------------------------------
  /** @param {string} file @returns {unknown} */
  const readJson = (file) => {
    const content =
      writes.get(file)?.content ?? fs.readFileSync(abs(file), 'utf8');
    try {
      return JSON.parse(content);
    } catch (error) {
      conflicts.push({
        code: 'unreadable',
        path: file,
        message: `is not valid JSON (${error instanceof Error ? error.message : 'unknown error'})`,
        fix: 'Repair the file, then run the command again.',
      });
      return null;
    }
  };
  const pkg = /** @type {{ scripts?: Record<string, string> } | null} */ (
    readJson('package.json')
  );
  /** @type {string[]} */
  const scripts = [];
  for (const group of removing) {
    for (const script of project.groups[group]?.packageScripts ?? []) {
      const command = pkg?.scripts?.[script];
      if (!pkg?.scripts || command === undefined || scripts.includes(script))
        continue;
      if (contentOf(group).script(script).has(valuePrint(command))) {
        scripts.push(script);
        delete pkg.scripts[script];
        continue;
      }
      if (isReturned(group)) continue;
      conflicts.push({
        code: 'edited-script',
        path: 'package.json',
        message: `scripts › ${script} was changed since the starter shipped it`,
        fix: `Rename your script (or remove it), then run the command again.`,
      });
    }
  }
  if (pkg && scripts.length) {
    writes.set('package.json', {
      kind: 'edit',
      content: JSON.stringify(pkg, null, 2),
      details: scripts.map((script) => `script ${script} removed`),
    });
  }

  // --- Translations -------------------------------------------------------------
  const additions = first ? (definition?.files ?? []) : [];
  const locales = localeFiles(root).flatMap((name) => {
    const file = `${LOCALES_DIR}/${name}`;
    const messages = /** @type {Record<string, unknown> | null} */ (
      readJson(file)
    );
    return messages ? [{ name, file, messages }] : [];
  });
  // Decided before anything is removed: a key goes from every language or none.
  const keys = [...removing].flatMap((group) =>
    (project.groups[group]?.i18nKeys ?? [])
      .filter(
        (key) =>
          !isReturned(group) ||
          locales.every(({ name, messages }) => {
            const value = getKey(messages, key);
            return (
              value === undefined ||
              contentOf(group).copy(key, name).has(valuePrint(value))
            );
          }),
      )
      .map((key) => ({ group, key })),
  );
  /** @type {unknown} */
  let source = null;
  for (const { name, file, messages } of locales) {
    /** @type {string[]} */
    const details = [];
    for (const { group, key } of keys) {
      const value = getKey(messages, key);
      if (value === undefined) continue;
      const prints = contentOf(group).copy(key, name);
      if (prints.has(valuePrint(value))) {
        removeKey(messages, key);
        details.push(`${key} removed`);
        continue;
      }
      if (!isReturned(group)) {
        conflicts.push({
          code: 'edited-copy',
          path: file,
          message: prints.size
            ? `"${key}" was changed since the starter shipped it, and the "${group}" group would remove it`
            : `"${key}" was added by this project, and the "${group}" group removes that key from every locale`,
          fix: 'Move the texts you need to a key of your own, then remove this one and run the command again.',
        });
      }
    }
    for (const folder of additions) {
      const copyFile = `${folder}/copy/${name}`;
      if (!fs.existsSync(abs(copyFile))) continue;
      const copy = /** @type {Record<string, unknown> | null} */ (
        readJson(copyFile)
      );
      if (!copy) continue;
      for (const conflict of copyConflicts(messages, copy)) {
        conflicts.push({
          code: 'exists',
          path: file,
          message: conflict,
          fix: `Rename your key: the "${profile}" profile adds that one.`,
        });
      }
      mergeCopy(messages, copy);
      details.push(`${[...flattenMessages(copy).keys()].join(', ')} added`);
    }
    if (name === 'en-US.json') source = messages;
    if (details.length) {
      writes.set(file, {
        kind: 'edit',
        content: JSON.stringify(messages, null, 2),
        details,
      });
    }
  }
  if (source && writes.has(`${LOCALES_DIR}/en-US.json`)) {
    writes.set(`${LOCALES_DIR}/${PSEUDO_LOCALE}`, {
      kind: 'edit',
      content: JSON.stringify(pseudoMessages(source), null, 2),
      details: ['regenerated'],
    });
  }

  // --- Files the profile brings -----------------------------------------------
  for (const folder of additions) {
    const from = `${folder}/files/`;
    for (const template of projectFiles.filter((f) => f.startsWith(from))) {
      const target = template.slice(from.length);
      const exists = fs.lstatSync(abs(target), { throwIfNoEntry: false });
      if (exists && !deletions.has(target)) {
        const link = linkIn(target);
        const prints = new Set(
          [baseline, ...baseline.released].flatMap(
            (release) => release.replaced[target] ?? [],
          ),
        );
        if (link || !prints.has(fingerprint(fs.readFileSync(abs(target))))) {
          conflicts.push({
            code: link ? 'link' : prints.size ? 'edited-file' : 'exists',
            path: target,
            message: `the "${profile}" profile brings its own version of this file, but it is ${link ? 'a symbolic link' : prints.size ? 'changed since the starter shipped it' : 'not the starter’s'}`,
            fix: 'Move your version aside, adopt, then reapply your changes.',
          });
          continue;
        }
      }
      writes.set(target, {
        kind: exists ? 'replace' : 'create',
        content: fs.readFileSync(abs(template), 'utf8'),
        details: [`from the "${profile}" profile`],
      });
      deletions.delete(target);
    }
  }

  // --- Imports of code that goes away --------------------------------------------
  conflicts.push(
    ...findBrokenImports({
      root,
      files: projectFiles,
      // Already refused for another reason, so its final content is unknown.
      skip: new Set(conflicts.map((conflict) => conflict.path)),
      deleted: new Set(deletions.keys()),
      written: new Map(
        [...writes].map(([file, { content }]) => [file, content]),
      ),
    }),
  );

  // --- The record -----------------------------------------------------------------
  const provenance = readProvenance(root, project.starter.source);
  /** @type {import('../project.mjs').Adoption} */
  const adoption = {
    date: project.adoption?.date ?? today,
    profile,
    removed: [...project.removed, ...pending],
    starter: {
      version: project.starter.version,
      commit: provenance.starterCommit,
      ...project.adoption?.starter,
    },
    project: project.adoption ? project.adoption.project : provenance.project,
  };
  writes.set(MANIFEST_FILE, {
    kind: 'edit',
    content: JSON.stringify({ ...project.raw, adoption }, null, 2),
    details: [
      first
        ? `records the ${profile} profile, starter ${adoption.starter.version}`
        : project.outdatedRecord
          ? 'adoption record rewritten in the current format'
          : 'adoption record updated',
    ],
  });

  // --- Format, so that a failure happens before anything is written ----------------
  /** @type {Operation[]} */
  const operations = [...deletions].map(([file, groups]) => ({
    kind: /** @type {const} */ ('delete'),
    path: file,
    details: [groups.join(', ')],
  }));
  if (!conflicts.length) {
    const config = await prettier.resolveConfig(abs('package.json'));
    for (const [file, { kind, content, details }] of writes) {
      const info = await prettier.getFileInfo(abs(file), {
        ignorePath: [abs('.prettierignore'), abs('.gitignore')],
      });
      let formatted = content;
      if (!info.ignored && info.inferredParser) {
        try {
          formatted = await prettier.format(content, {
            ...config,
            filepath: abs(file),
          });
        } catch (error) {
          conflicts.push({
            code: 'unreadable',
            path: file,
            message: `cannot be formatted after the change: ${error instanceof Error ? (error.message.split('\n')[0] ?? '') : String(error)}`,
            fix: 'Repair the file, then run the command again.',
          });
          continue;
        }
      }
      if (kind === 'edit' && fs.readFileSync(abs(file), 'utf8') === formatted) {
        continue;
      }
      operations.push({ kind, path: file, content: formatted, details });
    }
    if (!conflicts.length && !operations.length) {
      return result({ status: 'nothing', already });
    }
  }
  // The manifest is written last: it is what says the adoption happened.
  operations.sort(
    (a, b) =>
      Number(a.path === MANIFEST_FILE) - Number(b.path === MANIFEST_FILE) ||
      Number(a.kind !== 'delete') - Number(b.kind !== 'delete') ||
      (a.path < b.path ? -1 : 1),
  );
  return result({ pending, already, operations });
};

const SUFFIXES = [
  '',
  '.ts',
  '.tsx',
  '.mjs',
  '.js',
  '.json',
  '/index.ts',
  '/index.tsx',
];

/** Text the repository stores but never runs where it is. */
const NOT_EXECUTED =
  /^scripts\/(?:templates|profiles|adoption|architecture\/(?:fixtures|support))\//;

/**
 * Surviving code that imports a file this plan deletes: the product (or an
 * unmarked line in the starter) still uses it.
 * @param {{ root: string, files: string[], skip: Set<string>, deleted: Set<string>, written: Map<string, string> }} input
 * @returns {Conflict[]}
 */
const findBrokenImports = ({ root, files, skip, deleted, written }) => {
  if (!deleted.size) return [];
  const existing = new Set(files);
  const targets = [...new Set([...files, ...written.keys()])].filter(
    (file) =>
      /\.(?:tsx?|mjs|js)$/.test(file) &&
      !deleted.has(file) &&
      !skip.has(file) &&
      !NOT_EXECUTED.test(file),
  );
  return targets.flatMap((file) => {
    const text =
      written.get(file) ?? fs.readFileSync(path.join(root, file), 'utf8');
    // Real imports only: a string that contains code is not one.
    const { importedFiles } = ts.preProcessFile(text, true, true);
    return importedFiles.flatMap(({ fileName: specifier, pos }) => {
      const base = specifier.startsWith('.')
        ? path.posix.join(path.posix.dirname(file), specifier)
        : `src/${specifier}`;
      const candidates = SUFFIXES.map((suffix) => `${base}${suffix}`);
      const found = candidates.find(
        (candidate) => deleted.has(candidate) || existing.has(candidate),
      );
      if (!found || !deleted.has(found) || written.has(found)) return [];
      return [
        {
          code: /** @type {const} */ ('import'),
          path: file,
          line: text.slice(0, pos).split('\n').length,
          message: `imports ${specifier} (${found}), which this adoption deletes`,
          fix: 'Stop using it, or copy what you need into your own feature, then run the command again.',
        },
      ];
    });
  });
};

/**
 * What the plan means for every group, for people: it goes now, is gone since
 * an earlier run, or stays (with the flag that removes it later).
 *
 * @param {Pick<Plan, 'project' | 'pending'>} plan
 * @returns {{ verb: 'removes' | 'gone' | 'keeps', name: string, note: string }[]}
 */
export const groupEffects = ({ project, pending }) => {
  const names = Object.keys(project.groups);
  const gone = names.filter(
    (name) => project.removed.includes(name) && !pending.includes(name),
  );
  const kept = names.filter(
    (name) => !gone.includes(name) && !pending.includes(name),
  );
  return [
    ...pending.map((name) => ({
      verb: /** @type {const} */ ('removes'),
      name,
      note: '',
    })),
    ...gone.map((name) => ({
      verb: /** @type {const} */ ('gone'),
      name,
      note: 'removed earlier',
    })),
    ...kept.map((name) => {
      const flag = project.groups[name]?.flag;
      return {
        verb: /** @type {const} */ ('keeps'),
        name,
        note: flag ? `later: ${flag}` : '',
      };
    }),
  ];
};
