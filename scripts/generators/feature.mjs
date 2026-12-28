// @ts-check
/**
 * `pnpm gen feature`: a data feature in one of four patterns. They
 * are ordinary feature code to edit, not a runtime: what a record is, which
 * criteria a list has and which rules a form checks are the product's.
 */
import path from 'node:path';

import {
  copyFromTemplate,
  fromTemplate,
  KEBAB,
  refuse,
  toCamel,
  toKebab,
  toPascal,
} from '../lib/generator.mjs';

import {
  exists,
  humanize,
  labelsOf,
  onlyOptions,
  read,
  TEMPLATES,
} from './shared.mjs';

const RESERVED = new Set(['index', 'mocks', 'shared', 'common', 'components']);

/** The patterns, and the optional template parts each one keeps. */
export const PATTERNS = {
  /** One panel with a short, complete list. */
  list: { template: 'feature/list', parts: [] },
  /** Search, filter, sort and pages, and a record's own page. Read-only. */
  collection: { template: 'feature/records', parts: ['readonly'] },
  /** `collection` plus create, edit and (unless --no-delete) delete. */
  crud: { template: 'feature/records', parts: ['write', 'delete'] },
  /** A list of files and a way to add one: cancel, retry, limits. */
  upload: { template: 'feature/upload', parts: ['child', 'alone'] },
};

/** @param {import('./shared.mjs').Context} context @returns {import('./shared.mjs').Plan} */
export const featurePlan = (context) => {
  onlyOptions(context, ['entity', 'pattern', 'delete', 'parent', 'label']);
  const { root, name, options } = context;
  if (!KEBAB.test(name) || name.length > 40) {
    refuse(
      'name',
      `Invalid feature name "${name}". Use lowercase kebab-case (letters, digits, single dashes), at most 40 characters.`,
    );
  }
  if (RESERVED.has(name)) {
    refuse('name', `"${name}" is reserved. Choose another name.`);
  }
  const pattern = options.pattern ?? 'list';
  if (!Object.hasOwn(PATTERNS, pattern)) {
    refuse(
      'usage',
      `Unknown --pattern "${pattern}". Use list (default), collection, crud or upload.`,
    );
  }
  if (options.delete !== undefined && pattern !== 'crud') {
    refuse('usage', '--no-delete belongs to --pattern crud.');
  }
  if (options.parent !== undefined && pattern !== 'upload') {
    refuse('usage', '--parent belongs to --pattern upload.');
  }
  if (options.parent !== undefined && !KEBAB.test(options.parent)) {
    refuse(
      'usage',
      `Invalid --parent "${options.parent}". Use the parent's name in the API's addresses, e.g. --parent invoices for /invoices/<id>/${name}.`,
    );
  }
  if (exists(root, `src/features/${name}`)) {
    refuse('exists', `src/features/${name} already exists.`);
  }
  const pascal = toPascal(name);
  const entity =
    options.entity ??
    (pascal.length > 3 && pascal.endsWith('s') && !pascal.endsWith('ss')
      ? pascal.slice(0, -1)
      : `${pascal}Item`);
  if (!/^[A-Z][A-Za-z0-9]*$/.test(entity)) {
    refuse(
      'usage',
      `Invalid --entity "${entity}". Use PascalCase, e.g. --entity Note.`,
    );
  }
  const labels = labelsOf(root, options.label);
  const feature = toCamel(name);
  const entityCamel = entity.charAt(0).toLowerCase() + entity.slice(1);
  const handlers = `${entityCamel}Handlers`;
  const handlersFile = 'src/mocks/handlers.ts';
  if (
    new RegExp(`\\b(?:${handlers}|${entityCamel}Db)\\b`).test(
      read(root, handlersFile),
    )
  ) {
    refuse(
      'handler',
      `${handlersFile} already uses ${handlers}: another feature has the entity ${entity}. Choose another --entity.`,
      handlersFile,
    );
  }
  const title = humanize(name);
  const entityTitle = humanize(entity);
  const tokens = {
    __Feature__: pascal,
    __feature__: feature,
    __Entity__: entity,
    __entity__: entityCamel,
    __ENTITY__: toKebab(entity).replaceAll('-', '_').toUpperCase(),
    __feature_path__: name,
    __parent__: options.parent ?? '',
    __FeatureTitle__: title,
    __feature_title__: title.toLowerCase(),
    __EntityTitle__: entityTitle,
    __entity_title__: entityTitle.toLowerCase(),
    __loading_copy__: `Loading ${title.toLowerCase()}…`,
  };
  const { template, parts: all } =
    PATTERNS[/** @type {keyof typeof PATTERNS} */ (pattern)];
  const parts = all.filter(
    (part) =>
      (part !== 'delete' || options.delete !== false) &&
      (part !== 'child' || options.parent !== undefined) &&
      (part !== 'alone' || options.parent === undefined),
  );
  const templateDir = path.join(root, TEMPLATES, template);
  // The patterns with a pretend database, which tests must reset.
  const hasDb = pattern !== 'list';
  const what = {
    list: 'a list panel',
    collection: 'a read-only collection with a record page',
    crud: `a collection with create, edit${parts.includes('delete') ? ', delete' : ''} and a record page`,
    upload: `${options.parent ? `the files of one record in ${options.parent}` : 'a list of files'}, with an upload`,
  }[pattern];

  return {
    title: `feature "${name}": ${what ?? ''} (entity ${entity})`,
    creates: fromTemplate(templateDir, `src/features/${name}`, tokens, {
      parts,
    }),
    edits: [
      {
        path: handlersFile,
        marker: 'starter:gen mock-imports',
        insert: `import { ${hasDb ? `${entityCamel}Db, ${handlers}` : handlers} } from 'features/${name}/mocks';`,
        description: `import ${handlers}`,
        optional: `register ${handlers} from features/${name}/mocks in ${handlersFile}`,
      },
      {
        path: handlersFile,
        marker: 'starter:gen mock-handlers',
        insert: `...${handlers},`,
        description: `register ${handlers}`,
        optional: `add ...${handlers} to the handlers in ${handlersFile}`,
      },
      ...(hasDb
        ? [
            {
              path: handlersFile,
              marker: 'starter:gen mock-reset',
              insert: `${entityCamel}Db.reset();`,
              description: `reset ${entityCamel}Db between tests`,
              optional: `call ${entityCamel}Db.reset() in resetMockData (${handlersFile})`,
            },
          ]
        : []),
    ],
    copy: copyFromTemplate(templateDir, tokens, {
      nouns: ['__FeatureTitle__'],
      labels,
      parts,
      at: '__feature__',
    }),
    next: {
      list: [
        `Replace the sample model, endpoint and fixtures with the real API contract (docs/recipes/new-feature.md).`,
        `Show it on a page: pnpm gen view ${pascal} --group user --feature ${name} --nav`,
      ],
      upload: [
        `Say what may be uploaded, and where to: src/features/${name}/model.ts and api.ts (docs/recipes/uploads.md).`,
        `Show <${pascal}Uploads${options.parent ? ' parentId={…}' : ''} /> from features/${name} in the view it belongs to.`,
      ],
    }[pattern] ?? [
      `Show the list: pnpm gen view ${pascal} --group user --feature ${name} --nav`,
      `Show one record: pnpm gen view ${entity}Detail --group user --path '/${name}/:id' --feature ${name} --entry detail`,
      `Make it yours, starting at src/features/${name}/model.ts (docs/recipes/collections.md#make-it-yours).`,
    ],
    verify: ['pnpm validate'],
  };
};
