// @ts-check
/**
 * Applies a plan as one change: everything or nothing.
 *
 * New contents are first staged, and a journal says what is about to
 * happen, in `.starter-adopt/` (git-ignored, same disk, removed at the end).
 * Then each original is moved there and its replacement moved in. If any
 * step fails, the originals move back and nothing changed. If the process is
 * killed in between, the journal is still there: the next `pnpm adopt` puts
 * the originals back before it does anything (recoverInterrupted). Git is
 * never used to undo, so uncommitted work elsewhere is not at risk.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import { parseJson } from '../files.mjs';

export const WORK_DIR = '.starter-adopt';

/**
 * @typedef {import('./plan.mjs').Operation} Operation
 * @typedef {{ path: string, had: boolean, writes: string | null }} JournalEntry
 *   `had`: the file existed before; `writes`: sha256 of the new content
 * @typedef {Pick<typeof fs, 'mkdirSync' | 'renameSync' | 'writeFileSync'>} Io
 */

/** @param {Buffer | string} content */
const sha256 = (content) => createHash('sha256').update(content).digest('hex');

/** Removes folders a move emptied, up to the project root. @param {string} root @param {string} file */
const removeEmptyParents = (root, file) => {
  for (
    let dir = path.posix.dirname(file);
    dir !== '.';
    dir = path.posix.dirname(dir)
  ) {
    try {
      fs.rmdirSync(path.join(root, dir));
    } catch {
      return; // not empty (or already gone)
    }
  }
};

/**
 * Puts every original back. A file somebody changed after the interruption
 * is left alone and reported.
 * @param {string} root
 * @param {JournalEntry[]} journal
 * @returns {string[]} files that could not be restored
 */
const restore = (root, journal) => {
  /** @type {string[]} */
  const blocked = [];
  for (const entry of [...journal].reverse()) {
    const target = path.join(root, entry.path);
    const original = path.join(root, WORK_DIR, 'old', entry.path);
    const moved = fs.existsSync(original);
    if (entry.had && !moved) continue; // never touched
    if (fs.existsSync(target)) {
      if (sha256(fs.readFileSync(target)) !== entry.writes) {
        blocked.push(entry.path);
        continue;
      }
      fs.rmSync(target);
    }
    if (moved) {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.renameSync(original, target);
    } else removeEmptyParents(root, entry.path);
  }
  return blocked;
};

/**
 * Undoes an adoption that was killed half-way.
 * @param {string} root
 * @returns {{ recovered: boolean, blocked: string[] }}
 */
export const recoverInterrupted = (root) => {
  const work = path.join(root, WORK_DIR);
  const journalFile = path.join(work, 'journal.json');
  if (!fs.existsSync(work)) return { recovered: false, blocked: [] };
  if (!fs.existsSync(journalFile)) {
    // Killed while staging: only copies exist, the project is untouched.
    fs.rmSync(work, { recursive: true, force: true });
    return { recovered: false, blocked: [] };
  }
  const journal = /** @type {{ entries: JournalEntry[] }} */ (
    parseJson(fs.readFileSync(journalFile, 'utf8'))
  );
  const blocked = restore(root, journal.entries);
  if (!blocked.length) fs.rmSync(work, { recursive: true, force: true });
  return { recovered: true, blocked };
};

/**
 * @param {string} root
 * @param {Operation[]} operations
 * @param {Io} [io]  the calls that change files; tests make one of them fail
 */
export const applyOperations = (root, operations, io = fs) => {
  const work = path.join(root, WORK_DIR);
  const staged = (/** @type {string} */ file) => path.join(work, 'new', file);
  /** @type {JournalEntry[]} */
  const journal = operations.map((operation) => ({
    path: operation.path,
    had: fs.existsSync(path.join(root, operation.path)),
    writes: operation.kind === 'delete' ? null : sha256(operation.content),
  }));
  let started = false;
  // Outside the try block: a folder that exists belongs to another run.
  io.mkdirSync(work);
  try {
    for (const operation of operations) {
      if (operation.kind === 'delete') continue;
      io.mkdirSync(path.dirname(staged(operation.path)), { recursive: true });
      io.writeFileSync(staged(operation.path), operation.content);
      const original = path.join(root, operation.path);
      if (fs.existsSync(original)) {
        fs.chmodSync(staged(operation.path), fs.statSync(original).mode);
      }
    }
    // Renamed into place, so a journal that exists is complete.
    io.writeFileSync(
      path.join(work, 'journal.tmp'),
      `${JSON.stringify({ $comment: 'An interrupted `pnpm adopt` or `pnpm gen`. Run it again: it puts the originals back first.', entries: journal }, null, 2)}\n`,
    );
    io.renameSync(
      path.join(work, 'journal.tmp'),
      path.join(work, 'journal.json'),
    );
    started = true;
    for (const [index, entry] of journal.entries()) {
      const target = path.join(root, entry.path);
      if (entry.had) {
        const backup = path.join(work, 'old', entry.path);
        io.mkdirSync(path.dirname(backup), { recursive: true });
        io.renameSync(target, backup);
      }
      if (operations[index]?.kind === 'delete') continue;
      io.mkdirSync(path.dirname(target), { recursive: true });
      io.renameSync(staged(entry.path), target);
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    const blocked = started ? restore(root, journal) : [];
    if (!blocked.length) fs.rmSync(work, { recursive: true, force: true });
    throw new Error(
      blocked.length
        ? `${reason}\nThese files could not be put back; their originals are in ${WORK_DIR}/old: ${blocked.join(', ')}`
        : `${reason}\nEvery file was put back: nothing changed.`,
      { cause: error },
    );
  }
  for (const operation of operations) {
    if (operation.kind === 'delete') removeEmptyParents(root, operation.path);
  }
  fs.rmSync(work, { recursive: true, force: true });
};
