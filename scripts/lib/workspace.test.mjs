import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { createWorkspace } from './workspace.mjs';

/** @type {(() => void)[]} */
const cleanups = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

/** A project with packages, a tool's cache and a link that leads nowhere. */
const createProject = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'workspace-test-'));
  cleanups.push(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [file, text] of Object.entries({
    'package.json': '{ "name": "project" }',
    'src/index.ts': 'export {};\n',
    'store/left-pad/index.js': 'module.exports = 1;\n',
    'node_modules/.vite/deps.json': '{}',
  })) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), text);
  }
  for (const [name, target] of Object.entries({
    'left-pad': 'store/left-pad',
    'removed-by-an-upgrade': 'store/removed',
  })) {
    fs.symlinkSync(
      path.join(dir, target),
      path.join(dir, 'node_modules', name),
    );
  }
  return dir;
};

/** @param {string} project @param {{ git?: boolean }} [options] */
const copyOf = (project, options) => {
  const workspace = createWorkspace(project, 'workspace-copy-', options);
  cleanups.push(workspace.cleanup);
  return workspace;
};

describe('createWorkspace', () => {
  it('uses the installed packages, and only those', () => {
    const { dir } = copyOf(createProject());

    expect(fs.readdirSync(path.join(dir, 'node_modules'))).toEqual([
      'left-pad',
    ]);
    expect(
      fs.readFileSync(path.join(dir, 'node_modules/left-pad/index.js'), 'utf8'),
    ).toContain('module.exports');
  });

  it('copies files: a change in the copy stays there', () => {
    const project = createProject();
    const { dir } = copyOf(project);
    fs.writeFileSync(path.join(dir, 'src/index.ts'), 'changed');

    expect(fs.readFileSync(path.join(project, 'src/index.ts'), 'utf8')).toBe(
      'export {};\n',
    );
  });

  it('starts a history of its own on request', () => {
    const { run, changes, dir } = copyOf(createProject(), { git: true });

    expect(run('git', ['log', '--format=%s'], { quiet: true }).output).toBe(
      'chore: starter copy\n',
    );
    fs.writeFileSync(path.join(dir, 'src/new.ts'), '');
    expect(changes()).toBe('?? src/new.ts');
  });
});
