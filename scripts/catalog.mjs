#!/usr/bin/env node
// @ts-check
/**
 * Finds what exists before you create it (`pnpm catalog`).
 *
 *   pnpm catalog --task "ask before removing a row"
 *                                what to use for a task, in your own words:
 *                                import or command, example, what is left
 *                                to you, how to test it; the name of a thing
 *                                ("a date picker") is enough
 *   pnpm catalog --tasks         every task there is an answer for
 *   pnpm catalog                 one line per building block
 *   pnpm catalog <query>         matches by name, import path or prop name;
 *                                one match prints its full API and usages
 *   … --json                     the same as JSON
 *
 * Exit code: 0 found, 1 nothing found, 2 wrong options.
 *
 * Tasks are curated (scripts/catalog/capabilities.mjs) and searched by
 * scripts/lib/capabilities.mjs; a task search is separate because its JSON
 * has another shape: { task, results, blocks, notInThisProject }. `blocks`
 * are building blocks with that name ("a checkbox"), where no task has it.
 *
 * Building blocks are facts, generated from the source with the TypeScript
 * compiler: nothing there is hand-maintained or inferred from names.
 *
 * Building blocks: shared components (src/components), layouts and route
 * transitions (src/containers/Layouts, …/RouteTransitions), view-group page
 * shells (src/views/<group>/common) — folders whose index file is their
 * public API — and each feature's public API (src/features/<name>/index.ts).
 * For each: import path, exports, props of exported components (name, type,
 * required, JSDoc), the component's own JSDoc, stories (Storybook titles),
 * tests, files that import it, and the curated docs that mention it
 * (scripts/lib/catalog.mjs, shared with `pnpm design check`).
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { CAPABILITIES } from './catalog/capabilities.mjs';
import {
  describeCapability,
  findCapabilities,
  missingHere,
} from './lib/capabilities.mjs';
import { namedBlocks } from './lib/capability-names.mjs';
import { listBlocks, loadCatalog } from './lib/catalog.mjs';
import { readOptions } from './lib/options.mjs';

/**
 * @typedef {import('./lib/catalog.mjs').Prop} Prop
 * @typedef {import('./lib/catalog.mjs').Entry} Entry
 * @typedef {import('./lib/capabilities.mjs').Capability} Capability
 */

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const { values, positionals } = readOptions('catalog', {
  allowPositionals: true,
  options: {
    json: { type: 'boolean', default: false },
    task: { type: 'string' },
    tasks: { type: 'boolean', default: false },
  },
});

/** What each kind means for the reader. */
const KINDS = {
  component: 'installed',
  composition: 'installed parts, put together',
  generator: 'written by a command, then yours',
  recipe: 'a place to edit',
  optional: 'optional: needs a decision first',
  missing: 'not included',
};
/** @param {Capability} capability */
const line = ({ id, task, kind }) =>
  `  ${id.padEnd(20)} ${task} (${KINDS[kind]})`;

const tasksHere = CAPABILITIES.filter(
  (item) => !missingHere(root, item).length,
);
/** The search matches words; whoever reads this list understands them. */
const allTasks = () =>
  [
    'Everything there is an answer for (pnpm catalog --task <id>):',
    ...tasksHere.map(line),
    'None of these? docs/recipes/README.md#when-nothing-fits',
  ].join('\n');

if (values.tasks) {
  console.log(
    values.json
      ? JSON.stringify(
          tasksHere.map(({ id, kind, task }) => ({ id, kind, task })),
          null,
          2,
        )
      : allTasks(),
  );
  process.exit(0);
}

const propText = (/** @type {Prop} */ p) => `${p.name}${p.required ? '' : '?'}`;

/** One line for each. @param {readonly Entry[]} entries */
const printBlocks = (entries) => {
  for (const entry of entries) {
    const components = entry.exports.filter((e) => e.kind === 'component');
    const props = components.flatMap((c) => c.props.map(propText));
    console.log(
      `  ${entry.name.padEnd(26)} ${entry.kind.padEnd(9)} '${entry.importPath}'  ${components.length ? `props: ${props.join(', ') || '—'}` : `exports: ${entry.exports.map((e) => e.name).join(', ')}`}  · ${entry.stories.length} stories · used by ${entry.usedBy.length}`,
    );
  }
};

/** Its full API and usages. @param {Entry} entry */
const printBlock = (entry) => {
  console.log(
    `${entry.name} (${entry.kind}) — import from '${entry.importPath}'`,
  );
  for (const item of entry.exports) {
    console.log(
      `\n  export ${item.kind} ${item.name}${item.doc ? `\n    ${item.doc.replace(/\n/g, '\n    ')}` : ''}`,
    );
    for (const prop of item.props) {
      console.log(
        `    ${propText(prop).padEnd(22)} ${prop.type}${prop.doc ? `  — ${prop.doc.split('\n')[0]}` : ''}`,
      );
    }
  }
  console.log(
    `\n  stories: ${entry.stories.map((s) => `${s.title} (${s.file})`).join(', ') || 'none'}`,
  );
  console.log(`  tests:   ${entry.tests.join(', ') || 'none'}`);
  console.log(
    `  used by: ${entry.usedBy.length ? `${entry.usedBy.slice(0, 10).join(', ')}${entry.usedBy.length > 10 ? `, … (${entry.usedBy.length})` : ''}` : 'nothing yet'}`,
  );
  console.log(
    `  curated guidance mentioning it: ${entry.docs.join(', ') || 'none'}`,
  );
};

/** @param {string} task @returns {number} the exit code */
const answerTask = (task) => {
  const found = findCapabilities(task);
  const here = found.filter(
    ({ capability }) => !missingHere(root, capability).length,
  );
  const [best, ...others] = here;
  // A block with this very name says more than words in common; a task with
  // it (score 1) says how to use the block.
  const named = namedBlocks(task, listBlocks(root));
  const isAnswered = best?.isSure && (best.score === 1 || !named.isExact);
  const blocks = isAnswered ? [] : named.blocks;
  const elsewhere = found.filter((match) => !here.includes(match));
  if (values.json) {
    console.log(
      JSON.stringify(
        {
          task,
          results: here.map(({ capability, score, isSure }) => ({
            ...describeCapability(root, capability),
            score,
            isSure: isSure && !blocks.length,
          })),
          blocks: blocks.map(({ name, importPath }) => ({ name, importPath })),
          notInThisProject: elsewhere.map(({ capability }) => ({
            id: capability.id,
            task: capability.task,
            needs: missingHere(root, capability),
          })),
        },
        null,
        2,
      ),
    );
    return here.length + blocks.length ? 0 : 1;
  }

  if (blocks.length) {
    const names = new Set(blocks.map(({ importPath }) => importPath));
    const entries = loadCatalog(root).filter(({ importPath }) =>
      names.has(importPath),
    );
    const [entry, ...more] = entries;
    if (entry && !more.length) printBlock(entry);
    else printBlocks(entries);
    console.log(
      [
        '',
        ...(best
          ? [
              'Tasks close to it (pnpm catalog --task <id>):',
              ...here.slice(0, 3).map(({ capability }) => line(capability)),
            ]
          : []),
        'Not what you meant? Everything there is: pnpm catalog --tasks',
      ].join('\n'),
    );
  } else if (!best) {
    console.log(`[catalog] Nothing here fits "${task}".\n\n${allTasks()}`);
  } else if (!best.isSure) {
    console.log(
      [
        `[catalog] Not sure what fits "${task}". Closest:`,
        ...here.slice(0, 4).map(({ capability }) => line(capability)),
        '',
        allTasks(),
      ].join('\n'),
    );
  } else {
    const item = describeCapability(root, best.capability);
    /** @param {string} title @param {string[]} lines */
    const block = (title, lines) =>
      lines.length ? [`${title}`, ...lines.map((text) => `  ${text}`), ''] : [];
    console.log(
      [
        `${item.task} — ${KINDS[item.kind]} (${item.id})`,
        '',
        ...block('Use', item.imports),
        ...block('Run', item.commands),
        ...block('Edit', item.edit),
        ...block('Already handled', item.handles),
        ...block(
          item.kind === 'missing' ? 'Consider first' : 'Yours to decide',
          item.decide,
        ),
        ...block('Test', item.test ? [item.test] : []),
        ...block('Not for', item.not ? [item.not] : []),
        ...block('In use', item.seen),
        ...block('More', item.docs ? [item.docs] : []),
        ...(item.example
          ? block(
              `Example (${item.example.file})`,
              item.example.code.trimEnd().split('\n'),
            )
          : []),
        ...block(
          'Related',
          others.slice(0, 3).map(({ capability }) => line(capability).trim()),
        ),
        'Not what you meant? Everything there is: pnpm catalog --tasks',
      ]
        .join('\n')
        .trimEnd(),
    );
  }
  for (const { capability } of elsewhere) {
    console.log(
      `  Not part of this product: ${capability.task} (needs ${missingHere(root, capability).join(', ')}).`,
    );
  }
  return here.length + blocks.length ? 0 : 1;
};

if (values.task !== undefined) {
  process.exit(answerTask([values.task, ...positionals].join(' ').trim()));
}

const query = positionals.join(' ').trim().toLowerCase();
const entries = loadCatalog(root);

const exact = entries.filter((entry) => entry.name.toLowerCase() === query);
const matches = exact.length
  ? exact
  : query
    ? entries.filter(
        (entry) =>
          entry.name.toLowerCase().includes(query) ||
          entry.importPath.toLowerCase().includes(query) ||
          entry.exports.some(
            (e) =>
              e.name.toLowerCase().includes(query) ||
              e.props.some((p) => p.name.toLowerCase() === query),
          ),
      )
    : entries;

if (values.json) {
  console.log(JSON.stringify(matches, null, 2));
  process.exit(matches.length ? 0 : 1);
}

if (!matches.length) {
  // Not the name of a building block, but of a task: "navbar". And no
  // building block has a space in its name.
  if (/\s/.test(query) || findCapabilities(query)[0]?.isSure)
    process.exit(answerTask(query));
  console.log(
    `[catalog] Nothing matches "${query}" by name, import path or prop. Describe what you need instead: pnpm catalog --task "…".`,
  );
  process.exit(1);
}

if (matches.length > 1 || !query) {
  console.log(
    `[catalog] ${matches.length} public building block(s)${query ? ` matching "${query}"` : ''} — facts from source; guidance: docs/ui/foundation.md`,
  );
  printBlocks(matches);
  if (matches.length > 1)
    console.log('  (pass a more specific query for the full API and usages)');
  process.exit(0);
}

const [entry] = matches;
if (entry) printBlock(entry);
