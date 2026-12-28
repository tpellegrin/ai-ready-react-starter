import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { runStep } from './run-step.mjs';

/** @type {string} */
let dir;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'run-step-'));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

/** @param {string} source @param {number} [limitMs] */
const run = async (source, limitMs = 20_000) => {
  const logFile = path.join(dir, 'step.log');
  const code = await runStep({
    command: process.execPath,
    args: ['-e', source],
    cwd: dir,
    logFile,
    limitMs,
    env: { STEP_TEST: 'from the step' },
  });
  return { code, log: fs.readFileSync(logFile, 'utf8') };
};

/** @param {number} pid */
const isRunning = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

describe('runStep', () => {
  it('resolves with the exit code and keeps both outputs', async () => {
    const { code, log } = await run(
      'console.log(process.env.STEP_TEST); console.error("a problem"); process.exitCode = 3;',
    );
    expect(code).toBe(3);
    expect(log).toContain('from the step');
    expect(log).toContain('a problem');
    expect(log).not.toContain('[verify]');
  });

  it('stops a command that never ends, with everything it started', async () => {
    const wait = 'setInterval(() => {}, 1000)';
    const { code, log } = await run(
      `const { pid } = require('node:child_process').spawn(process.execPath, ['-e', ${JSON.stringify(wait)}], { stdio: 'inherit' });
       console.log('child ' + pid);
       ${wait}`,
      1500,
    );
    expect(code).toBe(124);
    expect(log).toContain('[verify] Stopped: not finished after');
    const pid = Number(/child (\d+)/.exec(log)?.[1]);
    expect(pid).toBeGreaterThan(0);
    await expect.poll(() => isRunning(pid)).toBe(false);
  });

  it('says when a command cannot start', async () => {
    const logFile = path.join(dir, 'step.log');
    const code = await runStep({
      command: path.join(dir, 'no-such-tool'),
      args: [],
      cwd: dir,
      logFile,
      limitMs: 20_000,
    });
    expect(code).toBe(127);
    expect(fs.readFileSync(logFile, 'utf8')).toContain('Could not start');
  });
});
