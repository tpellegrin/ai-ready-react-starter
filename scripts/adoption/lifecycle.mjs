// @ts-check
/**
 * `pnpm adopt:check --scenario lifecycle`: the adoption command on the real
 * starter, without browsers — every order of removal, repeated runs, a
 * product that reuses the reference's names, updates, refusals, and each
 * kind of history a project can have. The rules themselves are proven on a small
 * project in scripts/lib/adoption/*.test.mjs; this proves that the real
 * manifest, markers and starter.baseline.json cover the real code.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { parseJson } from '../lib/files.mjs';
import { createWorkspace } from '../lib/workspace.mjs';

import { contentsOf, filesOf, readManifest } from './harness.mjs';

const MANIFEST = 'starter.manifest.json';

/**
 * @param {{ projectRoot: string, report: import('./harness.mjs').Report, keep: boolean }} input
 */
export const runLifecycle = ({ projectRoot, report, keep }) => {
  /** @type {Array<ReturnType<typeof createWorkspace>>} */
  const copies = [];
  /** @param {{ git?: boolean }} [options] */
  const copy = (options = { git: true }) => {
    const workspace = createWorkspace(
      projectRoot,
      'starter-adopt-life-',
      options,
    );
    copies.push(workspace);
    return workspace;
  };
  /** @param {ReturnType<typeof createWorkspace>} workspace @param {string[]} args */
  const adopt = (workspace, ...args) => {
    const { status, output } = workspace.run(
      'node',
      ['scripts/adopt.mjs', ...args, '--json'],
      { quiet: true },
    );
    /** @type {{ status?: string, removing?: string[], conflicts?: Array<{ code: string, path: string }> }} */
    let result = {};
    try {
      result = /** @type {typeof result} */ (parseJson(output));
    } catch {
      // Not JSON: the output explains itself in the failure.
    }
    return { status, output, result };
  };
  /** @param {ReturnType<typeof createWorkspace>} workspace @param {string} file @param {string} text */
  const write = (workspace, file, text) => {
    const target = path.join(workspace.dir, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, text);
  };
  /** @param {ReturnType<typeof createWorkspace>} workspace @param {string} file @param {(text: string) => string} change */
  const edit = (workspace, file, change) =>
    write(
      workspace,
      file,
      change(fs.readFileSync(path.join(workspace.dir, file), 'utf8')),
    );
  /**
   * @param {ReturnType<typeof createWorkspace>} workspace @param {string} locale
   * @param {(messages: Record<string, Record<string, string>>) => void} change
   */
  const editCopy = (workspace, locale, change) =>
    edit(workspace, `src/i18n/locales/${locale}.json`, (text) => {
      const messages = /** @type {Record<string, Record<string, string>>} */ (
        parseJson(text)
      );
      change(messages);
      return JSON.stringify(messages);
    });
  const DEMO = '--remove-demo';
  const REFERENCE = '--remove-reference';

  try {
    // Orders of removal.
    const together = copy();
    const demoFirst = copy();
    const referenceFirst = copy();
    const runs = [
      adopt(together, DEMO, REFERENCE),
      adopt(demoFirst, DEMO),
      adopt(demoFirst, REFERENCE),
      adopt(referenceFirst, REFERENCE),
      adopt(referenceFirst, DEMO),
    ];
    const same = contentsOf(together.dir, [MANIFEST]);
    report.step(
      'lifecycle: demo then reference, reference then demo, and both at once give the same project',
      runs.every((run) => run.status === 0) &&
        contentsOf(demoFirst.dir, [MANIFEST]) === same &&
        contentsOf(referenceFirst.dir, [MANIFEST]) === same,
      runs.map((run) => run.output.slice(-600)).join('\n'),
    );

    // A product that reuses the reference's names, then repeats the command.
    write(
      demoFirst,
      'src/features/resources/index.ts',
      "export const resources = 'the product’s own';\n",
    );
    editCopy(demoFirst, 'en-US', (messages) => {
      messages.resources = { title: 'Our resources' };
    });
    edit(demoFirst, MANIFEST, (text) =>
      text.replace(/"date": "[^"]+"/, '"date": "2020-02-29"'),
    );
    const before = contentsOf(demoFirst.dir);
    const repeated = [
      adopt(demoFirst, REFERENCE),
      adopt(demoFirst, DEMO, REFERENCE),
      adopt(demoFirst, '--profile', 'application'),
    ];
    report.step(
      'lifecycle: repeating a removal changes nothing, not even the date, when the product reused those names',
      repeated.every(
        (run) => run.status === 0 && run.result.status === 'nothing',
      ) && contentsOf(demoFirst.dir) === before,
      repeated.map((run) => run.output).join('\n'),
    );

    // One old and one new group.
    const staged = copy();
    adopt(staged, REFERENCE);
    write(staged, 'src/features/resources/index.ts', 'export {};\n');
    const mixed = adopt(staged, DEMO, REFERENCE);
    report.step(
      'lifecycle: a request with one removed and one new group processes only the new one',
      mixed.status === 0 &&
        mixed.result.removing?.join() === 'demo' &&
        fs.existsSync(
          path.join(staged.dir, 'src/features/resources/index.ts'),
        ) &&
        !fs.existsSync(path.join(staged.dir, 'src/demo')),
      mixed.output,
    );

    // An update can bring back anything, here every file there is.
    const pristine = copy({ git: false });
    const updated = copy();
    adopt(updated, DEMO);
    const adopted = contentsOf(updated.dir);
    for (const file of filesOf(pristine.dir)) {
      if (file === MANIFEST) continue; // has the product's record
      fs.cpSync(path.join(pristine.dir, file), path.join(updated.dir, file));
    }
    const cameBack = contentsOf(updated.dir) !== adopted;
    const afterUpdate = adopt(updated, '--after-update');
    report.step(
      'lifecycle: --after-update takes away again what an update brought of removed groups',
      cameBack &&
        afterUpdate.status === 0 &&
        contentsOf(updated.dir) === adopted,
      afterUpdate.output.slice(-3000),
    );

    // Work the starter did not write.
    const edited = copy();
    write(edited, 'src/features/resources/notes.md', 'ignored by git\n');
    write(edited, 'src/demo/ours.ts', 'export {};\n');
    edit(
      edited,
      'src/features/resources/model.ts',
      (text) => `${text}\nexport const ours = 1;\n`,
    );
    edit(edited, 'src/mocks/handlers.ts', (text) =>
      text.replace(
        /(.*starter:reference-start\n)/,
        '$1// a line of the product\n',
      ),
    );
    editCopy(edited, 'pt-BR', (messages) => {
      messages.resources = { ...messages.resources, title: 'Nossos recursos' };
    });
    const untouched = contentsOf(edited.dir);
    const refused = adopt(edited, DEMO, REFERENCE);
    const reasons = (refused.result.conflicts ?? [])
      .map((conflict) => `${conflict.code} ${conflict.path}`)
      .sort();
    report.step(
      'lifecycle: added, ignored and edited files, regions and texts are refused by name, and nothing changes',
      refused.status === 1 &&
        contentsOf(edited.dir) === untouched &&
        JSON.stringify(reasons) ===
          JSON.stringify([
            'edited-copy src/i18n/locales/pt-BR.json',
            'edited-file src/features/resources/model.ts',
            'edited-region src/mocks/handlers.ts',
            'unknown-file src/demo/ours.ts',
            'unknown-file src/features/resources/notes.md',
          ]),
      refused.output,
    );

    // Histories.
    const archive = copy({ git: false });
    const fromArchive = adopt(archive, DEMO);
    const cloned = copy();
    const { source } = readManifest(cloned).starter;
    /** @param {string[]} args */
    const git = (...args) =>
      execFileSync('git', args, { cwd: cloned.dir, encoding: 'utf8' }).trim();
    const shared = git('rev-parse', 'HEAD');
    git('remote', 'add', 'origin', `${source}.git`);
    git('update-ref', 'refs/remotes/origin/main', shared);
    write(cloned, 'src/ours.ts', 'export {};\n');
    const own = cloned.commit('feat: the product’s first commit');
    const fromClone = adopt(cloned, DEMO);
    const records = [archive, cloned, together].map(
      (workspace) => readManifest(workspace).adoption,
    );
    const [unknown, proven, template] = records;
    report.step(
      'lifecycle: without git the origin is unknown; a clone proves the starter commit; a template’s own commit is never called the starter’s',
      fromArchive.status === 0 &&
        unknown?.project === null &&
        unknown.starter.commit === null &&
        fromClone.status === 0 &&
        proven?.starter.commit === shared &&
        proven.project?.commit === own &&
        template?.starter.commit === null &&
        /^[0-9a-f]{40}$/.test(template.project?.commit ?? ''),
      [fromArchive.output, fromClone.output, JSON.stringify(records)].join(
        '\n',
      ),
    );

    // Metadata that cannot be trusted stops every command that depends on it.
    const malformed = copy({ git: false });
    edit(malformed, MANIFEST, (text) =>
      text.replace('"adoption": null', '"adoption": "yes"'),
    );
    const stopped = [
      ['scripts/adopt.mjs', DEMO],
      ['scripts/verify.mjs', '--list'],
      ['scripts/check-docs.mjs'],
    ].map((args) => malformed.run('node', args, { quiet: true }));
    report.step(
      'lifecycle: a malformed manifest stops adopt, verify and docs:check with exit 2 and the reason',
      stopped.every(
        (run) =>
          run.status === 2 &&
          /starter\.manifest\.json is not valid/.test(run.output),
      ),
      stopped.map((run) => `${run.status} ${run.output}`).join('\n'),
    );
  } finally {
    for (const workspace of copies) {
      if (keep) console.log(`[adopt:check] Kept ${workspace.dir}`);
      else workspace.cleanup();
    }
  }
};
