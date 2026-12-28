import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { PlanError } from '../lib/generator.mjs';

import { flowPlan } from './index.mjs';

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);

describe('flowPlan', () => {
  it.each([
    ['a-1,a1', ['"a-1" → key a1', '"a1" → key a1', 'ReviewCheckA1']],
    // Different keys and components, but one folder on macOS and Windows.
    [
      'a-b1,ab-1',
      [
        'folder src/views/user/ReviewCheck/AB1',
        'folder src/views/user/ReviewCheck/Ab1',
      ],
    ],
  ])(
    'rejects steps that normalize to the same names (%s), before reading the project',
    (steps, expected) => {
      // An empty root: the refusal comes before any file is read.
      const root = fs.mkdtempSync(path.join(os.tmpdir(), 'flow-plan-'));
      /** @type {unknown} */
      let refusal;
      try {
        flowPlan({
          root,
          name: 'review-check',
          options: { group: 'user', steps },
        });
      } catch (error) {
        refusal = error;
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
      expect(refusal).toBeInstanceOf(PlanError);
      const [conflict] = /** @type {PlanError} */ (refusal).conflicts;
      expect(conflict?.code).toBe('name');
      for (const part of expected) expect(conflict?.message).toContain(part);
    },
  );

  it('plans similar but distinct steps with their own keys, components and folders', () => {
    const plan = flowPlan({
      root: projectRoot,
      name: 'review-check',
      options: { group: 'public', steps: 'a-1,a-2,b1' },
    });
    expect(plan.creates.map((file) => file.path)).toEqual([
      'src/views/public/ReviewCheck/A1/index.tsx',
      'src/views/public/ReviewCheck/A2/index.tsx',
      'src/views/public/ReviewCheck/B1/index.tsx',
      'src/views/public/ReviewCheck/ReviewCheck.test.tsx',
    ]);
    for (const locale of ['en-US', 'pt-BR', 'es-ES']) {
      expect(
        Object.keys(plan.copy[locale]?.messages.reviewCheck ?? {}),
      ).toEqual(['a1', 'a2', 'b1']);
    }
    // The names of the steps are the product's; the rest is translated.
    expect(plan.copy['pt-BR']?.pending).toEqual([
      'reviewCheck.a1.title',
      'reviewCheck.a2.title',
      'reviewCheck.b1.title',
    ]);
  });
});
