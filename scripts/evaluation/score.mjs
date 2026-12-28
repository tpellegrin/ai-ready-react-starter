// @ts-check
/** Turns a Playwright report of an oracle into expectations. */

/**
 * - fulfilled: it works in every browser it applies to.
 * - missing: what it is about is not there (`needs` in oracles/support.ts).
 * - broken: it is there and does not do what was asked.
 * @typedef {'fulfilled' | 'missing' | 'broken'} Status
 * @typedef {{ what: string, status: Status, detail: string }} Expectation
 *
 * @typedef {{
 *   projectName: string,
 *   annotations?: Array<{ type: string, description?: string }>,
 *   results: Array<{ status: string, error?: { message?: string } }>,
 * }} PlaywrightTest
 * @typedef {{
 *   suites?: Suite[],
 *   specs?: Array<{ title: string, tests: PlaywrightTest[] }>,
 * }} Suite
 */

// eslint-disable-next-line no-control-regex -- terminal colors
const COLORS = /\u001b\[[0-9;]*m/g;

/** @param {PlaywrightTest} test @returns {{ status: Status, detail: string } | null} */
const outcomeOf = ({ projectName, annotations = [], results }) => {
  const last = results.at(-1);
  if (last?.status === 'passed') return { status: 'fulfilled', detail: '' };
  if (last?.status === 'skipped') {
    const reason = annotations.find(({ type }) => type === 'skip')?.description;
    const missing = /^missing: (.*)/s.exec(reason ?? '')?.[1];
    // Skipped for another reason: does not apply to this browser.
    return missing === undefined
      ? null
      : { status: 'missing', detail: missing };
  }
  const message = (last?.error?.message ?? last?.status ?? 'did not run')
    .replace(COLORS, '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 4)
    .join(' · ');
  return { status: 'broken', detail: `${projectName}: ${message}` };
};

/** @type {Status[]} */
const WORST_FIRST = ['broken', 'missing', 'fulfilled'];

/** One entry per test title, with the worst it did in any browser. @param {Suite} report @returns {Expectation[]} */
export const expectationsOf = (report) => {
  /** @param {Suite} suite @returns {NonNullable<Suite['specs']>} */
  const specsOf = ({ suites = [], specs = [] }) => [
    ...specs,
    ...suites.flatMap(specsOf),
  ];
  // One spec per browser, all with the same title.
  /** @type {Map<string, PlaywrightTest[]>} */
  const byTitle = new Map();
  for (const { title, tests } of specsOf(report)) {
    byTitle.set(title, [...(byTitle.get(title) ?? []), ...tests]);
  }
  return [...byTitle].flatMap(([title, tests]) => {
    const outcomes = tests.flatMap((test) => outcomeOf(test) ?? []);
    const worst = WORST_FIRST.flatMap(
      (status) => outcomes.find((outcome) => outcome.status === status) ?? [],
    )[0];
    return worst ? [{ what: title, ...worst }] : [];
  });
};

/**
 * Why a scripted stage of this checkout is not what it should be. The
 * documented commands may leave things to do, but none that is done wrongly;
 * with the rest of a solution everything works. Both pass `pnpm validate`.
 * @param {{
 *   stage: 'commands' | 'complete', expectations: Expectation[],
 *   checks: { failed: string[], problems: string[] } | null,
 * }} result
 */
export const flawsOf = ({ stage, expectations, checks }) => [
  ...expectations
    .filter(
      ({ status }) =>
        status === 'broken' || (stage === 'complete' && status === 'missing'),
    )
    .map(({ what, status, detail }) => `${status}: ${what} (${detail})`),
  ...(checks?.failed ?? []).map((step) => `pnpm validate fails: ${step}`),
  ...(checks?.problems ?? []),
];

/** @param {Expectation[]} expectations */
export const countOf = (expectations) => {
  /** @param {Status} status */
  const count = (status) =>
    expectations.filter((expectation) => expectation.status === status).length;
  return {
    total: expectations.length,
    fulfilled: count('fulfilled'),
    missing: count('missing'),
    broken: count('broken'),
  };
};
