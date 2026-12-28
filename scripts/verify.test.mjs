// @ts-check
import { spawnSync } from 'node:child_process';

import { describe, expect, it } from 'vitest';

/** Refused calls only: any other would run checks and replace the report. */
const verify = (/** @type {string[]} */ ...args) =>
  spawnSync(process.execPath, ['scripts/verify.mjs', ...args], {
    encoding: 'utf8',
  });

describe('pnpm verify', () => {
  it.each([
    [['--group', 'validat'], '[verify] Unknown group "validat": validate.'],
    [['--only', 'formt'], '[verify] Unknown step(s): formt.'],
    [['--only', 'format', '--skip', 'format'], 'leave no step to run'],
    [['--fast'], "[verify] Unknown option '--fast'.\nOptions: --group <value>"],
  ])('refuses %j instead of passing without a check', (args, message) => {
    const { status, stderr } = verify(...args);

    expect(stderr).toContain(message);
    expect(stderr).not.toContain('at file:');
    expect(status).toBe(2);
  });
});
