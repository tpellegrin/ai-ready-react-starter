// @ts-check
/** `pnpm gen flow`: a multi-step journey (docs/flows.md). */
import fs from 'node:fs';
import path from 'node:path';

import { fill, KEBAB, refuse, toCamel, toPascal } from '../lib/generator.mjs';
import { PATHS_FILE } from '../lib/routes.mjs';

import {
  exists,
  humanize,
  onlyOptions,
  read,
  routeGroup,
  TEMPLATES,
} from './shared.mjs';

/** @type {Record<string, (step: string) => string>} */
const STEP_BODY = {
  'en-US': (step) => `What happens in the ${step} step.`,
  'pt-BR': () => 'O que acontece nesta etapa.',
  'es-ES': () => 'Qué ocurre en este paso.',
};

/** @param {import('./shared.mjs').Context} context @returns {import('./shared.mjs').Plan} */
export const flowPlan = (context) => {
  onlyOptions(context, ['group', 'steps']);
  const { root, name, options } = context;
  if (!KEBAB.test(name) || name.length > 40) {
    refuse(
      'name',
      `Invalid flow id "${name}". Flow ids are kebab-case URL segments (/flow/${name}/<step>), e.g. "account-setup".`,
    );
  }
  const steps = (options.steps ?? '')
    .split(',')
    .map((step) => step.trim())
    .filter(Boolean);
  if (steps.length < 2) {
    refuse(
      'usage',
      '--steps needs at least two kebab-case steps, e.g. --steps intro,details,review.',
    );
  }
  const bad = steps.filter((step) => !KEBAB.test(step));
  if (bad.length)
    refuse('name', `Invalid step name(s): ${bad.join(', ')}. Use kebab-case.`);
  if (new Set(steps).size !== steps.length)
    refuse('name', 'Step names must be unique.');

  const flowPascal = toPascal(name);
  const flowCamel = toCamel(name);
  const dir = `src/views/${options.group ?? '<group>'}/${flowPascal}`;
  // Distinct step names can normalize to the same key, component and folder
  // ("a-1" and "a1" both become A1); folders that differ only in case are
  // one folder on case-insensitive file systems.
  /** @type {Map<string, string[]>} */
  const byFolder = new Map();
  for (const step of steps) {
    const folder = toPascal(step).toLowerCase();
    byFolder.set(folder, [...(byFolder.get(folder) ?? []), step]);
  }
  const clashes = [...byFolder.values()].filter((same) => same.length > 1);
  if (clashes.length) {
    refuse(
      'name',
      [
        'Step names must stay distinct once normalized:',
        ...clashes.flatMap((clash) =>
          clash.map(
            (step) =>
              `  "${step}" → key ${toCamel(step)}, component ${flowPascal}${toPascal(step)}, folder ${dir}/${toPascal(step)}`,
          ),
        ),
        'Each step needs its own key, component and folder (folders that differ only in case are the same folder on macOS and Windows). Rename one of them.',
      ].join('\n'),
    );
  }

  const group = routeGroup(root, options.group);
  const pathsSource = read(root, PATHS_FILE);
  if (pathsSource.includes(`/flow/${name}/`)) {
    refuse('path', `The flow "${name}" already exists in ${PATHS_FILE}.`);
  }
  if (exists(root, dir)) {
    refuse('exists', `${dir} already exists.`);
  }
  const homeKey = group === 'user' ? 'dashboard' : 'index';
  if (!new RegExp(`^\\s+${homeKey}:`, 'm').test(pathsSource)) {
    refuse(
      'path',
      `paths.${homeKey} (where the flow ends) is missing from ${PATHS_FILE}; the generated last step navigates there.`,
    );
  }

  const template = fs.readFileSync(
    path.join(root, TEMPLATES, 'flow/step.tsx'),
    'utf8',
  );
  const stepInfo = steps.map((step, index) => ({
    step,
    key: toCamel(step),
    component: `${flowPascal}${toPascal(step)}`,
    title: humanize(step),
    first: index === 0,
    last: index === steps.length - 1,
    position: index + 1,
  }));
  const creates = stepInfo.map((info) => ({
    path: `${dir}/${toPascal(info.step)}/index.tsx`,
    content: fill(template, {
      __Component__: info.component,
      __position__: String(info.position),
      __total__: String(steps.length),
      __flowId__: name,
      __stepKey__: info.key,
      __copyKey__: `${flowCamel}.${info.key}`,
      __navHook__: info.last
        ? 'const { goBack } = useFlowNav();\n  const navigate = useNavigate();'
        : info.first
          ? 'const { goNext } = useFlowNav();'
          : 'const { goNext, goBack } = useFlowNav();',
      __extraImports__: info.last
        ? "import { paths } from 'globals/paths';\nimport { useNavigate } from 'react-router-dom';"
        : '',
      __prevButton__: info.first
        ? ''
        : 'prevButton: { onClick: () => goBack() },',
      __primaryLabel__: info.last
        ? 'flow.common.finish'
        : 'common.actions.continue',
      __primaryAction__: info.last
        ? `() => {\n            navigate(paths.${homeKey});\n          }`
        : '() => goNext()',
    }),
  }));

  const firstKey = stepInfo[0]?.key ?? '';
  const walk = stepInfo
    .flatMap((info, index) => {
      const lines = [
        `    expect(await heading('${info.title}')).toBeInTheDocument();`,
        '    await settleTransitions();',
      ];
      if (index === 1) {
        lines.push(
          "    await user.click(screen.getByRole('button', { name: 'Go back' }));",
          `    expect(await heading('${stepInfo[0]?.title ?? ''}')).toBeInTheDocument();`,
          '    await settleTransitions();',
          "    await user.click(screen.getByRole('button', { name: 'Continue' }));",
          `    expect(await heading('${info.title}')).toBeInTheDocument();`,
          '    await settleTransitions();',
        );
      }
      lines.push(
        info.last
          ? "    expect(screen.getByRole('button', { name: 'Finish' })).toBeEnabled();"
          : "    await user.click(screen.getByRole('button', { name: 'Continue' }));",
      );
      return lines;
    })
    .join('\n');
  creates.push({
    path: `${dir}/${flowPascal}.test.tsx`,
    content: fill(
      fs.readFileSync(path.join(root, TEMPLATES, 'flow/flow.test.tsx'), 'utf8'),
      {
        __FlowTitle__: humanize(name),
        __flowId__: name,
        __firstKey__: firstKey,
        __adapterImport__:
          group === 'user'
            ? "import { createFakeAuthAdapter, testUser } from 'test/auth';"
            : '',
        __renderOptions__: `{ ${
          group === 'user'
            ? 'adapter: createFakeAuthAdapter({ user: testUser }), '
            : ''
        }initialPath: paths.flow['${name}'].${firstKey} }`,
        __steps__: walk,
      },
    ),
  });

  const routeFile = `src/views/${group}/index.tsx`;
  return {
    title: `${group} flow "${name}" with ${steps.length} steps (/flow/${name}/…)`,
    creates,
    edits: [
      {
        path: PATHS_FILE,
        marker: 'starter:gen flow-paths',
        insert: [
          `'${name}': {`,
          ...stepInfo.map(
            (info) => `  ${info.key}: '/flow/${name}/${info.step}',`,
          ),
          '},',
        ].join('\n'),
        description: `paths.flow['${name}'] (step order = key order)`,
      },
      {
        path: routeFile,
        marker: 'starter:gen route-imports',
        insert: stepInfo
          .map(
            (info) =>
              `import { ${info.component} } from './${flowPascal}/${toPascal(info.step)}';`,
          )
          .join('\n'),
        description: `import the ${steps.length} steps`,
      },
      {
        path: routeFile,
        marker: 'starter:gen routes',
        insert: stepInfo
          .map(
            (info) =>
              `{ path: paths.flow['${name}'].${info.key}, Component: ${info.component} },`,
          )
          .join('\n'),
        imports: [{ name: 'paths', from: 'globals/paths' }],
        description:
          'register the steps (the /flow/ prefix enables the flow shell)',
      },
    ],
    copy: Object.fromEntries(
      Object.entries(STEP_BODY).map(([locale, body]) => [
        locale,
        {
          messages: {
            [flowCamel]: Object.fromEntries(
              stepInfo.map((info) => [
                info.key,
                { title: info.title, body: body(info.title.toLowerCase()) },
              ]),
            ),
          },
          // Only the steps' names need the product's words.
          pending:
            locale === 'en-US'
              ? []
              : stepInfo.map((info) => `${flowCamel}.${info.key}.title`),
        },
      ]),
    ),
    next: [
      `Link to the first step (paths.flow['${name}'].${firstKey}) from a page.`,
      "Replace the last step's finish action with the flow's real completion (a mutation, then navigation).",
      'Replace the step copy; the flow contract check verifies paths and routes.',
    ],
    verify: ['pnpm validate'],
  };
};
