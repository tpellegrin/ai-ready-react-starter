// @ts-check
/** `pnpm gen component`: shared UI, or a component one feature uses. */
import path from 'node:path';

import { fromTemplate, PASCAL, refuse } from '../lib/generator.mjs';

import {
  exists,
  featureExports,
  onlyOptions,
  sharedComponents,
  TEMPLATES,
} from './shared.mjs';

/** @param {import('./shared.mjs').Context} context @returns {import('./shared.mjs').Plan} */
export const componentPlan = (context) => {
  onlyOptions(context, ['feature', 'logic']);
  const { root, name, options } = context;
  if (!PASCAL.test(name) || name.length > 40) {
    refuse(
      'name',
      `Invalid component name "${name}". Use PascalCase (e.g. StatusBadge), at most 40 characters.`,
    );
  }
  const existing = sharedComponents(root).get(name);
  if (existing) {
    refuse(
      'exists',
      `${name} already exists (${existing}). Compose or extend it instead of adding a second one; \`pnpm catalog ${name}\` shows its API and usages.`,
    );
  }
  const feature = options.feature;
  if (feature) featureExports(root, feature);
  const dir = feature
    ? `src/features/${feature}/components/${name}`
    : `src/components/${name}`;
  if (exists(root, dir)) {
    refuse('exists', `${dir} already exists.`);
  }
  const logic = options.logic === true;
  const tokens = {
    __Name__: name,
    __scope__: feature ? `feature "${feature}"` : 'shared UI',
    __storyArgs__: logic
      ? "{ label: 'Summary', children: 'Example content' }"
      : "{ children: 'Example content' }",
    __testProps__: logic ? 'label="Summary"' : '',
  };
  const creates = fromTemplate(
    path.join(root, TEMPLATES, 'component'),
    dir,
    tokens,
    {
      include: (file) => {
        if (file === 'index.tsx') return !logic;
        if (file === 'index.with-logic.tsx' || file.startsWith('logic.')) {
          return logic;
        }
        // Shared UI is tested through stories (browser + axe); feature
        // components with a unit test next to them.
        if (file.endsWith('.stories.tsx')) return !feature;
        if (file.endsWith('.test.tsx')) return !!feature;
        return true;
      },
    },
  ).map((file) => ({
    ...file,
    path: file.path.replace(/index\.with-logic\.tsx$/, 'index.tsx'),
  }));

  return {
    title: `component ${name} in ${dir}${logic ? ' (with logic.ts)' : ''}`,
    creates,
    edits: feature
      ? [
          {
            path: `src/features/${feature}/index.ts`,
            marker: 'starter:gen exports',
            insert: `export { ${name} } from './components/${name}';`,
            description: `export ${name} from the feature's public API`,
            optional: `export ${name} from src/features/${feature}/index.ts if views need it (otherwise it stays internal to the feature)`,
          },
        ]
      : [],
    copy: {},
    next: [
      feature
        ? `Use it inside the feature or, if exported, from a view via 'features/${feature}'.`
        : `Import it as 'components/${name}'; its index.tsx is the public API (styles.ts and logic.ts stay private).`,
      'Replace the sample props with the real API; keep copy in t() and styles on theme tokens.',
    ],
    verify: feature
      ? ['pnpm validate']
      : ['pnpm validate', 'pnpm test:storybook'],
  };
};
