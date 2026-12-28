// @ts-check
/** Runs one check of `pnpm verify` with its output in a log and an end. */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';

const isWindows = process.platform === 'win32';
/** How long a check may take to stop by itself. */
const GRACE_MS = 5000;

/**
 * Stops a command and everything it started (pnpm starts the tool, the tool
 * its servers and browsers).
 * @param {import('node:child_process').ChildProcess} child
 * @param {NodeJS.Signals} signal
 */
const stop = (child, signal) => {
  if (child.pid === undefined) return;
  if (isWindows) {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F']);
    return;
  }
  try {
    process.kill(-child.pid, signal);
  } catch {
    // The whole group has ended already.
  }
};

/**
 * Resolves with the exit code, also when the command cannot start (127) or
 * does not end in time (124, as `timeout` does). Without a limit a check
 * that waits for something that never comes would keep whoever runs it
 * waiting too: a browser that loses its connection to the test server, for
 * example.
 * @param {{
 *   command: string, args: string[], cwd: string, logFile: string,
 *   limitMs: number, env?: Record<string, string>,
 *   onOutput?: (chunk: Buffer) => void,
 * }} step
 * @returns {Promise<number>}
 */
export const runStep = ({
  command,
  args,
  cwd,
  logFile,
  limitMs,
  env = {},
  onOutput,
}) =>
  new Promise((resolve) => {
    const out = fs.createWriteStream(logFile);
    const child = spawn(command, args, {
      cwd,
      env: { ...process.env, FORCE_COLOR: '0', ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
      // A group of its own, so all of it can be stopped.
      detached: !isWindows,
    });
    for (const stream of [child.stdout, child.stderr]) {
      stream.on('data', (/** @type {Buffer} */ chunk) => {
        out.write(chunk);
        onOutput?.(chunk);
      });
    }

    let isLate = false;
    /** @type {NodeJS.Timeout | undefined} */
    let force;
    const timer = setTimeout(() => {
      isLate = true;
      stop(child, 'SIGTERM');
      force = setTimeout(() => stop(child, 'SIGKILL'), GRACE_MS);
    }, limitMs);
    // Ctrl-C reaches this process only: the check is in another group.
    /** @param {NodeJS.Signals} signal */
    const onSignal = (signal) => {
      stop(child, 'SIGKILL');
      process.exit(signal === 'SIGINT' ? 130 : 143);
    };
    process.once('SIGINT', onSignal);
    process.once('SIGTERM', onSignal);

    let isFinished = false;
    /** @param {number} code @param {string} [note] */
    const finish = (code, note = '') => {
      // A command that cannot start reports an error and then closes.
      if (isFinished) return;
      isFinished = true;
      clearTimeout(timer);
      clearTimeout(force);
      process.off('SIGINT', onSignal);
      process.off('SIGTERM', onSignal);
      out.end(note, () => resolve(code));
    };
    child.on('error', (error) =>
      finish(127, `\n[verify] Could not start ${command}: ${error.message}\n`),
    );
    child.on('close', (code) =>
      isLate
        ? finish(
            124,
            `\n[verify] Stopped: not finished after ${Math.round(limitMs / 6000) / 10} minutes, so it was probably waiting for something that never came. Run it again; if it happens twice, the last lines above say where.\n`,
          )
        : finish(code ?? 1),
    );
  });
