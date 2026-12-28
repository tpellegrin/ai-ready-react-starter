// @ts-check
/** The evaluation as Markdown; the JSON next to it has every detail. */

/**
 * @typedef {import('./run.mjs').StageResult} StageResult
 * @typedef {import('./score.mjs').Expectation} Expectation
 * @typedef {import('./probes.mjs').Finding} Finding
 * @typedef {{
 *   name: string, commit: string,
 *   results: StageResult[],
 *   notRun: Array<{ task: string, why: string }>,
 *   catalog: Finding[] | null,
 *   adoption: Expectation[],
 * }} RevisionResult
 * @typedef {{
 *   startedAt: string, seconds: number,
 *   tasks: Array<{ id: string, title: string }>,
 *   revisions: RevisionResult[],
 * }} Evaluation
 */

/** @param {string[][]} rows the first is the head */
const table = ([head = [], ...rows]) =>
  [head, head.map(() => '---'), ...rows]
    .map(
      (row) =>
        `| ${row.map((cell) => cell.replaceAll('|', '\\|')).join(' | ')} |`,
    )
    .join('\n');

const STAGES = {
  commands: 'commands only',
  complete: 'with the rest of the solution',
};

/** @param {StageResult} result */
const row = (result) => {
  const { counts, scope, reuse, bundle, checks } = result;
  const files = scope.reduce(
    (sum, { created, edited }) => sum + created + edited,
    0,
  );
  const lines = scope
    .filter(({ layer }) =>
      ['feature', 'page', 'shared', 'brand'].includes(layer),
    )
    .reduce((sum, layer) => sum + layer.lines, 0);
  return [
    `${counts.fulfilled} of ${counts.total}`,
    String(counts.missing),
    String(counts.broken),
    String(result.manual.length + result.untranslated.length),
    `${files} files, ${lines} lines of code`,
    `${reuse.sharedModules.length} shared, ${reuse.ownElements} own elements, ${reuse.rawControls} raw controls`,
    checks
      ? `${checks.passed ? 'pass' : `fail (${checks.failed.join(', ')})`}, ${checks.seconds} s`
      : 'not run',
    bundle ? `${bundle.firstVisitJs} kB, all ${bundle.allJs} kB` : '—',
  ];
};

/** @param {Evaluation} evaluation */
export const toMarkdown = ({ startedAt, seconds, tasks, revisions }) => {
  const title = new Map(tasks.map((task) => [task.id, task.title]));
  const parts = [
    '# Evaluation, scripted part',
    `${startedAt}, ${Math.round(seconds / 60)} minutes. How to read it: docs/evaluation.md.`,
    'A script did these tasks: the documented commands, and then a solution that was written beforehand. It shows what the platform makes possible and what it leaves to do. **It says nothing about how well an agent does them**: that needs the comparison in docs/evaluation.md.',
    '- **missing**: nothing on the page does this. **broken**: something does, wrongly.\n- **by hand**: manual steps the generator names, and texts still in English in another language.',
    '## Tasks',
    table([
      [
        'Task',
        'Revision',
        'Stage',
        'Works',
        'Missing',
        'Broken',
        'By hand',
        'Written',
        'Reuse',
        '`pnpm validate`',
        'JavaScript, first visit',
      ],
      ...tasks.flatMap(({ id }) =>
        revisions.flatMap(({ name, results, notRun }) => [
          ...results
            .filter((result) => result.task === id)
            .map((result) => [id, name, STAGES[result.stage], ...row(result)]),
          ...notRun
            .filter((entry) => entry.task === id)
            .map(({ why }) => [
              id,
              name,
              `not run: ${why}`,
              ...Array.from({ length: 8 }, () => ''),
            ]),
        ]),
      ),
    ]),
  ];

  parts.push('## What does not work');
  const problems = revisions.flatMap(({ name, results }) =>
    results
      .map(
        (result) =>
          /** @type {const} */ ([
            result,
            [
              list(result.expectations),
              ...(result.checks?.problems ?? []).map(
                (problem) => `- **\`pnpm validate\`** ${problem}`,
              ),
            ]
              .filter(Boolean)
              .join('\n'),
          ]),
      )
      .filter(([, unmet]) => unmet)
      .map(
        ([{ task, stage }, unmet]) =>
          `### ${title.get(task)}: ${name}, ${STAGES[stage]}\n\n${unmet}`,
      ),
  );
  parts.push(
    ...(problems.length ? problems : ['Nothing: every expectation is met.']),
  );

  parts.push('## Adoption leaves the product alone');
  for (const { name, adoption } of revisions) {
    const unmet = list(adoption);
    parts.push(
      `**${name}**: ${adoption.filter(({ status }) => status === 'fulfilled').length} of ${adoption.length}.${unmet ? `\n\n${unmet}` : ''}`,
    );
  }

  parts.push('## Finding the answer in the words of the task');
  for (const { name, catalog } of revisions) {
    if (!catalog) {
      parts.push(`**${name}**: the catalog cannot be asked in words.`);
      continue;
    }
    const right = catalog.filter(({ isRight }) => isRight).length;
    const three = catalog.filter(({ isAmongThree }) => isAmongThree).length;
    parts.push(
      `**${name}**: ${right} of ${catalog.length} first, ${three} among the first three.`,
      table([
        ['Question', 'Expected', 'Answers', ''],
        ...catalog.map(({ ask, expects, found, isRight, isAmongThree }) => [
          ask,
          expects?.join(' or ') ?? 'nothing fits',
          found.join(', ') || 'no match',
          isRight ? '✓' : isAmongThree ? 'later' : '✗',
        ]),
      ]),
    );
  }
  return `${parts.join('\n\n')}\n`;
};

/** @param {Expectation[]} expectations */
const list = (expectations) =>
  expectations
    .filter(({ status }) => status !== 'fulfilled')
    .map(
      ({ what, status, detail }) =>
        `- **${status}** ${what}${detail ? ` (${detail.split('\n')[0]?.slice(0, 240)})` : ''}`,
    )
    .join('\n');
