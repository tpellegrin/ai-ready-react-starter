import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/** @param {string} text @returns {unknown} */
const parseJson = (text) => JSON.parse(text);

/**
 * @typedef {{
 *   name: string, kind: string, importPath: string,
 *   exports: Array<{ name: string, props: Array<{ name: string, type: string, required: boolean }> }>,
 *   stories: Array<{ title: string }>, usedBy: string[], docs: string[],
 * }} Entry
 */
const entriesOf = (/** @type {string} */ text) =>
  /** @type {Entry[]} */ (parseJson(text));

/** @param {string[]} args */
const catalog = (args) =>
  spawnSync(process.execPath, ['scripts/catalog.mjs', ...args], {
    cwd: root,
    encoding: 'utf8',
  });

describe('pnpm catalog', () => {
  it('reports facts from source for a building block', () => {
    const result = catalog(['Button', '--json']);
    expect(result.status).toBe(0);
    const [button] = entriesOf(result.stdout);
    expect(button).toMatchObject({
      name: 'Button',
      kind: 'component',
      importPath: 'components/Button',
    });
    const component = button?.exports.find((e) => e.name === 'Button');
    expect(component?.props).toContainEqual(
      expect.objectContaining({
        name: 'label',
        type: 'string',
        required: true,
      }),
    );
    // Global JSX augmentations (data-allow-*) are not the component's props.
    expect(component?.props.some((p) => p.name.startsWith('data-'))).toBe(
      false,
    );
    expect(button?.stories[0]?.title).toBe('Components/Button');
    expect(button?.usedBy.length).toBeGreaterThan(0);
    expect(button?.docs).toContain('docs/ui/foundation.md');
  }, 30_000);

  it('lists the page shells of view groups as layouts', () => {
    const result = catalog(['PublicPageLayout', '--json']);
    const [shell] = entriesOf(result.stdout);
    expect(shell).toMatchObject({
      name: 'PublicPageLayout',
      kind: 'layout',
      importPath: 'views/public/common/PublicPageLayout',
    });
    expect(shell?.exports.map((e) => e.name)).toEqual(['PublicPageLayout']);
  }, 30_000);

  it('finds building blocks by prop name', () => {
    const result = catalog(['legend', '--json']);
    const names = entriesOf(result.stdout).map((e) => e.name);
    expect(names).toEqual(['RadioGroup']);
  }, 30_000);

  it('says so (exit 1) when nothing matches', () => {
    const result = catalog(['NoSuchBuildingBlock']);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('Nothing matches');
  }, 30_000);
});

describe('pnpm catalog --task', () => {
  it.each([[['--task', 'add a navbar']], [['navbar']]])(
    'answers with an import, an example and what is left to decide: %j',
    (args) => {
      const result = catalog(args);
      expect(result.status).toBe(0);
      expect(result.stdout).toContain(
        "import { SiteHeader } from 'components/SiteHeader';",
      );
      expect(result.stdout).toContain('Yours to decide');
      expect(result.stdout).toContain(
        'Example (scripts/catalog/examples/site-navigation.tsx)',
      );
    },
  );

  it('shows the building block if no task has the name', () => {
    const result = catalog(['--task', 'a checkbox']);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("import from 'components/Form/Checkbox'");
    expect(result.stdout).toContain('Tasks close to it');

    const answer = parseJson(
      catalog(['--task', 'a checkbox', '--json']).stdout,
    );
    expect(answer).toMatchObject({
      task: 'a checkbox',
      blocks: [{ name: 'Checkbox', importPath: 'components/Form/Checkbox' }],
      notInThisProject: [],
    });
  }, 30_000);

  it('recommends no task beside the block that was asked for', () => {
    const { results, blocks } =
      /** @type {{ results: Array<{ isSure: boolean }>, blocks: unknown[] }} */ (
        parseJson(catalog(['--task', 'add a button', '--json']).stdout)
      );
    expect(blocks).toEqual([
      { name: 'Button', importPath: 'components/Button' },
    ]);
    expect(results.filter(({ isSure }) => isSure)).toEqual([]);
  });

  it('says when it is not sure, and lists everything there is', () => {
    const result = catalog(['--task', 'a banner']);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Not sure what fits "a banner". Closest:');
    expect(result.stdout).toContain('Everything there is an answer for');
  });

  it('exits with 1 if nothing fits', () => {
    const result = catalog(['--task', 'quantum entanglement']);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('Nothing here fits');
  });
});
