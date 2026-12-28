// @ts-check
/**
 * `pnpm gen view`: a page with its path and route. With --feature it shows
 * the feature's public entry: its list (`…Collection`, or the `…Panel` of the
 * small pattern), or with `--entry detail` one record (`…Record`). List and
 * record pages link each other, whichever is generated last.
 */
import fs from 'node:fs';
import path from 'node:path';

import { parseJson } from '../lib/files.mjs';
import {
  copyFromTemplate,
  fromTemplate,
  joinCopies,
  PASCAL,
  refuse,
  toCamel,
  toKebab,
  toPascal,
} from '../lib/generator.mjs';
import { flattenMessages } from '../lib/i18n.mjs';
import {
  pathParameters,
  PATHS_FILE,
  readRouteEntries,
  routeCollision,
  routePathProblem,
} from '../lib/routes.mjs';

import {
  declaredPaths,
  exists,
  featureExports,
  GROUPS,
  humanize,
  labelsOf,
  onlyOptions,
  read,
  routeGroup,
  sharedComponents,
  TEMPLATES,
} from './shared.mjs';

/** Present when the product keeps TanStack Query out of pages without data. */
const DATA_PROVIDER = 'src/api/DataProvider.tsx';
/** Names on `paths` that are not pages. */
const RESERVED_KEYS = ['flow', 'onboarding'];

/**
 * The page that shows a feature's component, or null.
 * @param {string} root @param {string} group @param {string} component
 * @returns {{ file: string, key: string, source: string } | null}
 */
const pageShowing = (root, group, component) => {
  const table = `src/views/${group}/index.tsx`;
  if (!exists(root, table)) return null;
  for (const { key, module } of readRouteEntries(read(root, table))) {
    const file = path.posix.join('src/views', group, module, 'index.tsx');
    if (!exists(root, file)) continue;
    const source = read(root, file);
    if (new RegExp(`<${component}\\b`).test(source)) {
      return { file, key, source };
    }
  }
  return null;
};

/** @param {string} root @param {string} key dotted */
const englishText = (root, key) => {
  const text = flattenMessages(
    parseJson(read(root, 'src/i18n/locales/en-US.json')),
  ).get(key);
  return typeof text === 'string' ? text : '';
};

/**
 * What --feature and --entry select, from what the feature really exports.
 * @param {string} root @param {string} feature @param {'list' | 'detail'} entry
 */
const featureEntry = (root, feature, entry) => {
  const names = featureExports(root, feature);
  const pascal = toPascal(feature);
  const collection = names.find((name) => name === `${pascal}Collection`);
  const record = names.find((name) => /[a-z0-9]Record$/.test(name));
  const search = names.find((name) => /[a-z0-9]Search$/.test(name));
  const index = `src/features/${feature}/index.ts`;
  const has = `${index} exports ${names.join(', ') || 'nothing'}`;
  if (entry === 'detail') {
    if (!record) {
      refuse(
        'export',
        `--entry detail shows one record, but ${has}: no component whose name ends in "Record". \`pnpm gen feature <name> --pattern collection\` (or crud) writes one.`,
        index,
      );
    }
    return { kind: 'record', entity: record.replace(/Record$/, '') };
  }
  if (collection) {
    if (!search) {
      refuse(
        'export',
        `The list page keeps ${collection}'s criteria in its address and needs their definition, but ${has}. Export it from the feature (like \`invoiceSearch\`, a SearchDefinition).`,
        index,
      );
    }
    const entity = search.replace(/Search$/, '');
    return { kind: 'collection', entity: toPascal(entity) };
  }
  if (names.includes(`${pascal}Panel`)) return { kind: 'page', entity: '' };
  return refuse(
    'export',
    `${has}: neither ${pascal}Collection nor ${pascal}Panel. Generate the page without --feature and compose the feature's components in it.`,
    index,
  );
};

/** @param {import('./shared.mjs').Context} context @returns {import('./shared.mjs').Plan} */
export const viewPlan = (context) => {
  onlyOptions(context, [
    'group',
    'path',
    'feature',
    'entry',
    'nav',
    'eager',
    'label',
  ]);
  const { root, name, options } = context;
  if (!PASCAL.test(name) || name.length > 40) {
    refuse(
      'name',
      `Invalid view name "${name}". Use PascalCase, e.g. Reports.`,
    );
  }
  const { feature } = options;
  const group = routeGroup(root, options.group);
  const entry = options.entry ?? 'list';
  if (entry !== 'list' && entry !== 'detail') {
    refuse(
      'usage',
      `Unknown --entry "${entry}". Use list (default) or detail.`,
    );
  }
  if (options.entry && !feature) {
    refuse('usage', '--entry chooses what of a --feature the page shows.');
  }
  const labels = labelsOf(root, options.label);
  const { kind, entity } = feature
    ? featureEntry(root, feature, entry)
    : { kind: 'page', entity: '' };
  const pascal = toPascal(feature ?? '');
  const building = sharedComponents(root).get(name);
  if (building || (feature && featureExports(root, feature).includes(name))) {
    refuse(
      'export',
      `${name} is already a component (${building ?? `src/features/${feature ?? ''}`}); a page with the same name could not use it. Choose another name${kind === 'record' ? `, e.g. ${entity}Detail` : ''}.`,
    );
  }

  // --- Address --------------------------------------------------------------
  const list =
    kind === 'record' ? pageShowing(root, group, `${pascal}Collection`) : null;
  const declared = declaredPaths(root);
  if (kind === 'record' && !list) {
    refuse(
      'feature',
      `A record page leads back to its list, and no ${group} page shows <${pascal}Collection> yet. Generate it first: pnpm gen view ${pascal} --group ${group} --feature ${feature ?? ''}${group === 'guest' ? '' : ' --nav'}`,
    );
  }
  const listPath = declared.find((d) => d.key === list?.key)?.path;
  const routePath =
    options.path ?? (listPath ? `${listPath}/:id` : `/${toKebab(name)}`);
  const problem =
    routePathProblem(routePath) ??
    (routePath.startsWith('/flow/')
      ? '/flow/ belongs to flows (pnpm gen flow)'
      : null);
  if (problem) {
    refuse(
      'path',
      `Invalid --path "${routePath}": ${problem}. Examples: /reports, /account/settings, /invoices/:id.`,
    );
  }
  const params = pathParameters(routePath);
  if (kind === 'record' && params.length !== 1) {
    refuse(
      'path',
      `--entry detail needs a path with one parameter, the record's id: e.g. --path '${listPath ?? ''}/:id' (got ${routePath}).`,
    );
  }
  if (kind === 'collection' && params.length) {
    refuse(
      'path',
      `${routePath} has a parameter, but the page would show the list. For one record add --entry detail.`,
    );
  }
  if (options.nav && group === 'guest') {
    refuse(
      'usage',
      '--nav adds a link to the navigation of signed-in or public pages; guest pages have none.',
    );
  }
  if (options.nav && params.length) {
    refuse(
      'usage',
      `--nav needs a fixed address; ${routePath} has parameters.`,
    );
  }
  const taken = declared.find(
    (other) => routeCollision(other.path, routePath) === 'same',
  );
  if (taken) {
    refuse(
      'path',
      `${routePath} is already ${taken.path === routePath ? '' : `matched by ${taken.path}, `}declared in ${PATHS_FILE} (${taken.group} › ${taken.key}).`,
      PATHS_FILE,
    );
  }
  // The address alone says whether a page is public (docs/routing.md).
  const across = declared.find(
    (other) =>
      other.group !== 'flow' &&
      (other.group === 'public') !== (group === 'public') &&
      routeCollision(other.path, routePath) === 'overlap',
  );
  if (across) {
    refuse(
      'path',
      `${routePath} and ${across.path} (${across.group} › ${across.key}) share addresses, but one is public and the other depends on the session, so only one of them would open. Choose a path of its own.`,
      PATHS_FILE,
    );
  }
  const notes = declared
    .filter((other) => routeCollision(other.path, routePath) === 'overlap')
    .map(({ path: other }) => {
      const [fixed, open] =
        pathParameters(other).length < params.length
          ? [other, routePath]
          : [routePath, other];
      return `${fixed} is matched before ${open}, so a record can never use that text as its id.`;
    });
  const key = toCamel(name);
  if (RESERVED_KEYS.includes(key) || declared.some((d) => d.key === key)) {
    refuse(
      'path',
      `paths.${key} already exists in ${PATHS_FILE}. Choose another name.`,
      PATHS_FILE,
    );
  }
  const dir = `src/views/${group}/${name}`;
  if (exists(root, dir)) refuse('exists', `${dir} already exists.`);

  // --- Files ------------------------------------------------------------------
  const title = humanize(name);
  const entityCamel = toCamel(entity);
  const recordPage =
    kind === 'collection' ? pageShowing(root, group, `${entity}Record`) : null;
  const recordRoute = declared.find((d) => d.key === recordPage?.key);
  const asksDelete =
    kind === 'record' &&
    exists(root, `src/features/${feature ?? ''}/components/${entity}Record`) &&
    /\bonDeleted\b/.test(
      read(
        root,
        `src/features/${feature ?? ''}/components/${entity}Record/index.tsx`,
      ),
    );
  const needsData =
    group === 'public' && !!feature && exists(root, DATA_PROVIDER);
  const tokens = {
    __Feature__: pascal,
    __feature_path__: feature ?? '',
    __Entity__: entity,
    __entity__: entityCamel,
    __EntityTitle__: humanize(entity || name),
    __entity_title__: humanize(entity || name).toLowerCase(),
    __Name__: name,
    __key__: key,
    __title__: title,
    __title_lower__: title.toLowerCase(),
    __param__: params[0] ?? '',
    __recordKey__: recordPage?.key ?? '',
    __recordParam__: pathParameters(recordRoute?.path ?? '')[0] ?? '',
    __listKey__: list?.key ?? '',
    __listTitle__: `${group}.${list?.key ?? ''}.title`,
    __listTitleText__: englishText(root, `${group}.${list?.key ?? ''}.title`),
    __featureImport__:
      kind === 'page' && feature
        ? `import { ${pascal}Panel } from 'features/${feature}';`
        : '',
    __featureElement__:
      kind === 'page' && feature
        ? needsData
          ? `<DataProvider><${pascal}Panel /></DataProvider>`
          : `<${pascal}Panel />`
        : '',
    __dataImport__:
      kind === 'page' && needsData
        ? "import { DataProvider } from 'api/DataProvider';"
        : '',
  };
  const templates = path.join(root, TEMPLATES, 'view');
  const parts = [
    group,
    ...(group === 'user' ? [] : ['open']),
    ...(needsData ? ['data'] : []),
    ...(exists(root, 'src/auth') ? ['session'] : []),
    ...(recordPage ? ['record'] : []),
    ...(asksDelete ? ['delete'] : []),
  ];
  const creates = [
    ...fromTemplate(
      path.join(templates, kind === 'page' ? group : kind),
      dir,
      tokens,
      { parts },
    ),
    // Pages without the signed-in layout bring their own column; the plain
    // guest template has it already.
    ...(group !== 'user' && !(kind === 'page' && group === 'guest')
      ? [
          {
            path: `${dir}/styles.ts`,
            content: fs
              .readFileSync(path.join(templates, 'guest/styles.ts'), 'utf8')
              .replaceAll('__Name__', name),
          },
        ]
      : []),
  ];

  // --- Registrations --------------------------------------------------------------
  const eager = options.eager === true;
  const routeFile = `src/views/${group}/index.tsx`;
  /** @type {import('../lib/generator.mjs').Edit[]} */
  const edits = [
    {
      path: PATHS_FILE,
      marker: `starter:gen ${group}-paths`,
      insert: `${key}: '${routePath}',`,
      description: `paths.${key} = '${routePath}'`,
    },
    ...(eager
      ? [
          {
            path: routeFile,
            marker: 'starter:gen route-imports',
            insert: `import { ${name} } from './${name}';`,
            description: `import ${name}`,
          },
        ]
      : []),
    {
      path: routeFile,
      marker: 'starter:gen routes',
      insert: eager
        ? `{ path: paths.${key}, Component: ${name} },`
        : [
            '{',
            `  path: paths.${key},`,
            `  lazy: () => import('./${name}').then(({ ${name} }) => ({ Component: ${name} })),`,
            '},',
          ].join('\n'),
      // A group without pages does not import the paths yet.
      imports: [{ name: 'paths', from: 'globals/paths' }],
      description: `${eager ? '' : 'lazy '}route for paths.${key}`,
    },
  ];
  if (options.nav && group !== 'guest') {
    edits.push({
      path: GROUPS[group].nav,
      marker: `starter:gen ${group}-nav`,
      insert: [
        `<SiteHeaderLink to={paths.${key}}>`,
        `  {t('${group}.nav.${key}')}`,
        '</SiteHeaderLink>',
      ].join('\n'),
      description: `navigation link to paths.${key}`,
      optional: `link to paths.${key} from your navigation (${group}.nav.${key} copy was added)`,
    });
  }
  if (list) {
    const param = params[0] === 'id' ? 'id' : `${params[0] ?? ''}: id`;
    const prop = `recordHref={(id) => buildPath(paths.${key}, { ${param} })}`;
    if (list.source.includes('recordHref=')) {
      notes.push(`${list.file} already links its rows to a page; check which.`);
    } else {
      edits.push({
        path: list.file,
        marker: `starter:gen ${entityCamel}-record-link`,
        insert: prop,
        imports: [
          { name: 'buildPath', from: 'globals/navigation/pathParams' },
          { name: 'paths', from: 'globals/paths' },
        ],
        description: `link the list's rows to paths.${key}`,
        optional: `pass ${prop} to <${pascal}Collection> in ${list.file}, so its rows link here`,
      });
    }
  }

  const copyOptions = { nouns: ['__title__'], labels };
  const copy =
    kind === 'record'
      ? {}
      : joinCopies(
          copyFromTemplate(templates, tokens, {
            ...copyOptions,
            parts: kind === 'page' ? ['intro'] : [],
            at: `${group}.__key__`,
          }),
          ...(options.nav
            ? [
                Object.fromEntries(
                  [...['en-US', 'pt-BR', 'es-ES'], ...Object.keys(labels)].map(
                    (locale) => [
                      locale,
                      {
                        messages: {
                          [group]: { nav: { [key]: labels[locale] ?? title } },
                        },
                        pending:
                          locale === 'en-US' || labels[locale]
                            ? []
                            : [`${group}.nav.${key}`],
                      },
                    ],
                  ),
                ),
              ]
            : []),
        );
  const shows = {
    page: feature ? `, with features/${feature}` : '',
    collection: `: the list of features/${feature ?? ''}`,
    record: `: one record of features/${feature ?? ''}`,
  }[kind];
  return {
    title: `${group} page ${name} at ${routePath}${eager ? '' : ' (lazy route)'}${shows ?? ''}`,
    creates,
    edits,
    copy,
    notes,
    next: [
      ...(kind === 'page' ? ['Replace the intro copy, in every locale.'] : []),
      ...(kind === 'collection' && !recordPage
        ? [
            `Show one record: pnpm gen view ${entity}Detail --group ${group} --path '${routePath}/:id' --feature ${feature ?? ''} --entry detail`,
          ]
        : []),
      ...(params.length && kind === 'page'
        ? [
            `Read the address with usePathParams(paths.${key}) and link to it with buildPath.`,
          ]
        : []),
      ...(eager
        ? [
            'Eager route: fine for light pages; drop --eager to code-split pages with forms or dialogs.',
          ]
        : []),
    ],
    verify: ['pnpm validate', 'pnpm test:e2e'],
  };
};
