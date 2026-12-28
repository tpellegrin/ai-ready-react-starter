// @ts-check
/**
 * Route paths as the tools see them: one grammar and one reader of
 * src/globals/paths.ts for the generators, `pnpm design check` and the build
 * check. At runtime the same patterns go through React Router's `matchPath`
 * (src/globals/navigation/returnTo.ts) and `buildPath` (pathParams.ts).
 */
import ts from 'typescript';

export const PATHS_FILE = 'src/globals/paths.ts';

const STATIC = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PARAM = /^:[a-z][A-Za-z0-9]*$/;

/**
 * What is wrong with a page path, or null. Pages start with a static
 * segment: a pattern such as `/:slug` would claim every address of the app,
 * so signed-out visitors would be asked to sign in for a mistyped URL.
 * @param {string} path
 */
export const routePathProblem = (path) => {
  if (path === '/') return null;
  if (!path.startsWith('/') || path.endsWith('/')) {
    return 'start with "/" and do not end with one';
  }
  const segments = path.slice(1).split('/');
  const bad = segments.find((s) => !STATIC.test(s) && !PARAM.test(s));
  if (bad !== undefined) {
    return `"${bad}" is neither a lowercase segment (account-settings) nor a parameter (:id)`;
  }
  if (!STATIC.test(segments[0] ?? '')) {
    return 'the first segment must be fixed text: a leading parameter would match every page';
  }
  const names = segments.filter((s) => s.startsWith(':'));
  if (new Set(names).size !== names.length)
    return 'parameter names must differ';
  return null;
};

/** The parameter names of a path. @param {string} path */
export const pathParameters = (path) =>
  path
    .split('/')
    .filter((segment) => segment.startsWith(':'))
    .map((segment) => segment.slice(1));

/** Paths that match exactly the same addresses. @param {string} path */
export const routeShape = (path) => path.replaceAll(/:[A-Za-z0-9]+/g, ':');

/**
 * How two paths collide: `same` (they match the same addresses, whatever
 * the parameters are called), `overlap` (the router prefers the fixed text,
 * so one value of the other's parameter can never be reached), or null.
 * @param {string} a
 * @param {string} b
 */
export const routeCollision = (a, b) => {
  if (routeShape(a) === routeShape(b)) return 'same';
  const [left, right] = [a.split('/'), b.split('/')];
  const overlaps =
    left.length === right.length &&
    left.every((segment, index) => {
      const other = right[index] ?? '';
      return (
        segment === other || segment.startsWith(':') || other.startsWith(':')
      );
    });
  return overlaps ? 'overlap' : null;
};

/** Whether a concrete address belongs to a path. @param {string} path @param {string} address */
export const matchesRoute = (path, address) => {
  const pattern = path.split('/');
  const actual = (address.split(/[?#]/, 1)[0] ?? '').split('/');
  return (
    pattern.length === actual.length &&
    pattern.every(
      (segment, index) =>
        segment === actual[index] ||
        (segment.startsWith(':') && actual[index] !== ''),
    )
  );
};

/** @param {ts.Expression} node @returns {ts.ObjectLiteralExpression | null} */
const objectOf = (node) => {
  let current = node;
  while (ts.isAsExpression(current) || ts.isSatisfiesExpression(current)) {
    current = current.expression;
  }
  return ts.isObjectLiteralExpression(current) ? current : null;
};

/**
 * Every declared page path: `guestPaths`, `userPaths`, … → group and key;
 * flow steps → group `flow`, key `<flow>.<step>`.
 * @param {string} source  contents of src/globals/paths.ts
 * @returns {{ group: string, key: string, path: string }[]}
 */
export const readRoutePaths = (source) => {
  const file = ts.createSourceFile(
    PATHS_FILE,
    source,
    ts.ScriptTarget.Latest,
    true,
  );
  /** @type {{ group: string, key: string, path: string }[]} */
  const found = [];
  /** @param {string} group @param {string} prefix @param {ts.ObjectLiteralExpression} object */
  const visit = (group, prefix, object) => {
    for (const property of object.properties) {
      if (!ts.isPropertyAssignment(property)) continue;
      const name =
        ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)
          ? property.name.text
          : null;
      if (name === null) continue;
      const key = `${prefix}${name}`;
      const nested = objectOf(property.initializer);
      if (nested) visit(group, `${key}.`, nested);
      else if (ts.isStringLiteralLike(property.initializer)) {
        found.push({ group, key, path: property.initializer.text });
      }
    }
  };
  for (const statement of file.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const { name, initializer } of statement.declarationList
      .declarations) {
      const group = ts.isIdentifier(name)
        ? /^([a-z]+)Paths$/.exec(name.text)?.[1]
        : undefined;
      const object = initializer ? objectOf(initializer) : null;
      if (group && object) visit(group, '', object);
    }
  }
  return found;
};

/**
 * A route table with what its entries refer to: the names it imports and the
 * constants and functions beside it.
 * @param {string} source
 * @param {string} file
 */
const parseTable = (source, file) => {
  const tree = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  /** @type {Map<string, string>} name → module */
  const imported = new Map();
  /** @type {Map<string, ts.Node>} */
  const locals = new Map();
  for (const statement of tree.statements) {
    if (ts.isImportDeclaration(statement)) {
      const from = statement.moduleSpecifier;
      const bindings = statement.importClause?.namedBindings;
      if (!ts.isStringLiteral(from) || !bindings) continue;
      if (!ts.isNamedImports(bindings)) continue;
      for (const { name } of bindings.elements) {
        imported.set(name.text, from.text);
      }
    } else if (ts.isFunctionDeclaration(statement) && statement.name) {
      locals.set(statement.name.text, statement);
    } else if (ts.isVariableStatement(statement)) {
      for (const { name, initializer } of statement.declarationList
        .declarations) {
        if (ts.isIdentifier(name) && initializer) {
          locals.set(name.text, initializer);
        }
      }
    }
  }
  return { tree, imported, locals };
};

/**
 * What an object says under `name`: the value of a property, or a method.
 * @param {ts.ObjectLiteralExpression} object @param {string} name
 * @returns {ts.Node | undefined}
 */
const memberOf = (object, name) => {
  for (const member of object.properties) {
    if (!member.name || !ts.isIdentifier(member.name)) continue;
    if (member.name.text !== name) continue;
    return ts.isPropertyAssignment(member) ? member.initializer : member;
  }
  return undefined;
};

/** Every node below (and including) `node`. @param {ts.Node} node @returns {ts.Node[]} */
const nodesIn = (node) => {
  /** @type {ts.Node[]} */
  const nodes = [node];
  ts.forEachChild(node, (child) => {
    nodes.push(...nodesIn(child));
  });
  return nodes;
};

/**
 * The modules a `lazy` member imports, directly or through a function of the
 * same file (`lazy: loadItems`).
 * @param {ts.Node} lazy @param {Map<string, ts.Node>} locals
 */
const lazyModules = (lazy, locals) =>
  nodesIn(
    (ts.isIdentifier(lazy) ? locals.get(lazy.text) : undefined) ?? lazy,
  ).flatMap((node) => {
    if (
      !ts.isCallExpression(node) ||
      node.expression.kind !== ts.SyntaxKind.ImportKeyword
    ) {
      return [];
    }
    const [specifier] = node.arguments;
    return specifier && ts.isStringLiteralLike(specifier)
      ? [specifier.text]
      : [];
  });

/** The objects of a route table, groups and their children alike. @param {ts.Node} tree */
const objectsIn = (tree) =>
  nodesIn(tree).filter((node) => ts.isObjectLiteralExpression(node));

/**
 * The modules a route table loads on demand, `lazy: () => import('./X')`
 * (or `lazy: loadX`, a function in the same file), as project paths without
 * extension. The route table is the only list of lazy pages: whatever it
 * declares lazy must stay out of the initial bundle (scripts/check-build.mjs).
 * @param {string} source
 * @param {string} file  project path of the route table
 * @returns {string[]}
 */
export const readLazyRoutes = (source, file) => {
  const { tree, locals } = parseTable(source, file);
  const folder = file.split('/').slice(0, -1);
  /** @param {string} specifier */
  const toProjectPath = (specifier) => {
    if (!specifier.startsWith('.')) return `src/${specifier}`;
    const parts = [...folder];
    for (const part of specifier.split('/')) {
      if (part === '..') parts.pop();
      else if (part !== '.') parts.push(part);
    }
    return parts.join('/');
  };
  const modules = objectsIn(tree).flatMap((object) => {
    const lazy = memberOf(object, 'lazy');
    return lazy ? lazyModules(lazy, locals).map(toProjectPath) : [];
  });
  return [...new Set(modules)];
};

/**
 * Which page each route of a table shows: the `paths.<key>` of the entry and
 * the module it renders (`./Items`), eager or lazy.
 * @param {string} source
 * @returns {{ key: string, module: string }[]}
 */
export const readRouteEntries = (source) => {
  const { tree, imported, locals } = parseTable(source, 'routes.tsx');
  /** @param {ts.ObjectLiteralExpression} object */
  const moduleOf = (object) => {
    const lazy = memberOf(object, 'lazy');
    if (lazy) return lazyModules(lazy, locals)[0];
    const component = memberOf(object, 'Component');
    if (component) return imported.get(component.getText(tree));
    const element = memberOf(object, 'element');
    if (!element) return undefined;
    // An element may be wrapped: the page is the part that is a neighbor.
    return nodesIn(element)
      .flatMap((node) =>
        ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)
          ? [imported.get(node.tagName.getText(tree))]
          : [],
      )
      .find((module) => module?.startsWith('.'));
  };
  return objectsIn(tree).flatMap((object) => {
    const path = memberOf(object, 'path');
    if (!path || !ts.isPropertyAccessExpression(path)) return [];
    if (path.expression.getText(tree) !== 'paths') return [];
    const module = moduleOf(object);
    return module ? [{ key: path.name.text, module }] : [];
  });
};
