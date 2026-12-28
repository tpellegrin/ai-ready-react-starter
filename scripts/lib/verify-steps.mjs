// @ts-check
/**
 * The checks of `pnpm verify` (scripts/verify.mjs), in order. CI runs the
 * same package scripts as jobs (.github/workflows/ci.yml); `pnpm docs:check`
 * fails when a step's script is missing there.
 *
 * - `script` is a package.json script (or a pnpm command such as `audit`);
 *   `args` are appended for machine-readable output, so the package scripts
 *   stay the single definition of each check.
 * - `group: 'validate'` steps are the fast set (`pnpm validate`).
 * - `needs` skips a step when a step it depends on failed.
 * - `mode: 'starter'` steps check the starter itself (what adoption removes,
 *   and the adopted copies). They do not exist for a product: which one this
 *   is comes from starter.manifest.json (scripts/lib/project.mjs).
 * - `{artifact}` in args/env is replaced by reports/verify/<artifact>.
 * - `limitMinutes`: a step that has not finished by then hangs. It is
 *   stopped and fails (scripts/lib/run-step.mjs).
 */

/** Several times what the slowest step takes on a slow machine. */
export const LIMIT_MINUTES = 15;

/**
 * @typedef {{
 *   id: string,
 *   label: string,
 *   script: string,
 *   args?: string[],
 *   env?: Record<string, string>,
 *   artifact?: string,
 *   parser?: string,
 *   group?: 'validate',
 *   needs?: string[],
 *   mode?: 'starter',
 *   limitMinutes?: number,
 * }} Step
 */

/** @param {string} artifact */
const vitestJson = (artifact) => ({
  args: [
    '--reporter=default',
    '--reporter=json',
    '--outputFile.json={artifact}',
  ],
  artifact,
  parser: 'vitest',
});

/** @type {Step[]} */
const steps = [
  {
    id: 'format',
    label: 'format',
    script: 'format:check',
    parser: 'prettier',
    group: 'validate',
  },
  {
    id: 'lint',
    label: 'lint (ESLint, boundaries)',
    script: 'lint',
    args: ['--format', 'json', '--output-file', '{artifact}'],
    artifact: 'lint.json',
    parser: 'eslintJson',
    group: 'validate',
  },
  {
    id: 'stylelint',
    label: 'styles (Stylelint)',
    script: 'lint:css',
    args: ['--formatter', 'json', '--output-file', '{artifact}'],
    artifact: 'stylelint.json',
    parser: 'stylelintJson',
    group: 'validate',
  },
  {
    id: 'typecheck',
    label: 'types',
    script: 'typecheck',
    args: ['--pretty', 'false'],
    parser: 'tsc',
    group: 'validate',
  },
  {
    id: 'i18n',
    label: 'translations',
    script: 'i18n:check',
    parser: 'markedLines',
    group: 'validate',
  },
  {
    id: 'docs',
    label: 'docs and command references',
    script: 'docs:check',
    parser: 'markedLines',
    group: 'validate',
  },
  {
    id: 'architecture',
    label: 'architecture fixtures',
    script: 'arch:check',
    parser: 'markedLines',
    group: 'validate',
  },
  {
    id: 'design',
    label: 'composition plans (design/)',
    script: 'design:check',
    parser: 'markedLines',
    group: 'validate',
  },
  {
    id: 'baseline',
    label: 'ownership baseline (starter.baseline.json)',
    script: 'adopt:baseline',
    args: ['--check'],
    parser: 'markedLines',
    group: 'validate',
    mode: 'starter',
  },
  {
    id: 'tooling',
    label: 'tooling tests',
    script: 'test:tooling',
    ...vitestJson('tooling.json'),
    group: 'validate',
  },
  {
    id: 'unit',
    label: 'unit and integration tests',
    script: 'test:run',
    ...vitestJson('unit.json'),
    group: 'validate',
  },
  {
    id: 'audit',
    label: 'production dependency audit',
    script: 'audit',
    args: ['--prod', '--audit-level=high'],
  },
  {
    id: 'coverage',
    label: 'coverage floors',
    script: 'test:cov',
    ...vitestJson('coverage.json'),
  },
  {
    id: 'build',
    label: 'production build',
    script: 'build',
    // starter:session-start
    env: {
      VITE_API_BASE_URL:
        process.env.VITE_API_BASE_URL ?? 'https://api.example.test',
    },
    // starter:session-end
  },
  {
    id: 'check-build',
    label: 'build inspection',
    script: 'check:build',
    parser: 'markedLines',
    needs: ['build'],
  },
  // starter:demo-start
  { id: 'build-demo', label: 'demo build', script: 'build:demo' },
  {
    id: 'check-build-demo',
    label: 'demo build inspection',
    script: 'check:build:demo',
    parser: 'markedLines',
    needs: ['build-demo'],
  },
  // starter:demo-end
  {
    id: 'storybook',
    label: 'Storybook tests (Chromium, WebKit, axe)',
    script: 'test:storybook',
    ...vitestJson('storybook.json'),
  },
  {
    id: 'storybook-build',
    label: 'Storybook build',
    script: 'storybook:build',
  },
  {
    id: 'e2e',
    label: 'end-to-end tests',
    script: 'test:e2e',
    args: ['--reporter=list,json'],
    env: {
      PLAYWRIGHT_JSON_OUTPUT_FILE: '{artifact}',
      PLAYWRIGHT_JSON_OUTPUT_NAME: '{artifact}',
    },
    artifact: 'e2e.json',
    parser: 'playwright',
  },
  {
    id: 'design-regression',
    label: 'design baselines (visual regression)',
    script: 'design:regress',
    parser: 'markedLines',
  },
  {
    id: 'generator',
    label: 'generator check',
    script: 'gen:check',
    parser: 'markedLines',
  },
  {
    id: 'adoption',
    label: 'adoption check',
    script: 'adopt:check',
    parser: 'markedLines',
    mode: 'starter',
    // Every scenario runs a whole `pnpm verify`, whose steps have limits.
    limitMinutes: 240,
  },
];

/**
 * The steps that apply to a project.
 * @param {{ mode: 'starter' | 'product' }} project
 */
export const stepsFor = ({ mode }) =>
  steps.filter((step) => !step.mode || step.mode === mode);
