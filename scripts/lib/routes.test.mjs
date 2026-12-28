import fs from 'node:fs';

import { describe, expect, it } from 'vitest';

import {
  matchesRoute,
  pathParameters,
  PATHS_FILE,
  readLazyRoutes,
  readRouteEntries,
  readRoutePaths,
  routeCollision,
  routePathProblem,
} from './routes.mjs';

describe('route paths', () => {
  it.each([
    '/',
    '/items',
    '/account/settings',
    '/items/:id',
    '/items/:itemId/notes/:noteId',
    '/items/:id/edit',
  ])('accepts %s', (path) => {
    expect(routePathProblem(path)).toBeNull();
  });

  it.each([
    ['items', /start with/],
    ['/items/', /do not end/],
    ['/Items', /neither/],
    ['/items/:', /neither/],
    ['/items/:Id', /neither/],
    ['/items/:id?', /neither/],
    ['/items/*', /neither/],
    ['/items//x', /neither/],
    ['/:slug', /first segment/],
    ['/a/:id/b/:id', /must differ/],
  ])('refuses %s', (path, reason) => {
    expect(routePathProblem(path)).toMatch(reason);
  });

  it('names parameters', () => {
    expect(pathParameters('/items/:itemId/notes/:noteId')).toEqual([
      'itemId',
      'noteId',
    ]);
  });

  it.each([
    ['/items/:id', '/items/:itemId', 'same'],
    ['/items', '/items', 'same'],
    ['/items/:id', '/items/new', 'overlap'],
    ['/items/:id/edit', '/items/new/:tab', 'overlap'],
    ['/items', '/items/:id', null],
    ['/items/:id', '/notes/:id', null],
  ])('%s and %s: %s', (a, b, expected) => {
    expect(routeCollision(a, b)).toBe(expected);
    expect(routeCollision(b, a)).toBe(expected);
  });

  it('matches concrete addresses, with or without a query', () => {
    expect(matchesRoute('/items/:id', '/items/42?tab=notes')).toBe(true);
    expect(matchesRoute('/items/:id', '/items/')).toBe(false);
    expect(matchesRoute('/items/:id', '/items/42/edit')).toBe(false);
  });
});

describe('readRoutePaths', () => {
  it('reads groups, keys and flow steps', () => {
    expect(
      readRoutePaths(`
        const helper = { ignored: '/ignored' };
        export const guestPaths = {
          index: '/',
          // note: '/commented',
          signIn: '/sign-in',
        } as const;
        export const flowPaths = {
          'set-up': { start: '/flow/set-up/start' },
        } as const satisfies Record<string, unknown>;
        export const paths = { ...guestPaths, flow: flowPaths } as const;
      `),
    ).toEqual([
      { group: 'guest', key: 'index', path: '/' },
      { group: 'guest', key: 'signIn', path: '/sign-in' },
      { group: 'flow', key: 'set-up.start', path: '/flow/set-up/start' },
    ]);
  });

  it('reads this project, and every page path follows the grammar', () => {
    const found = readRoutePaths(fs.readFileSync(PATHS_FILE, 'utf8'));
    expect(found.length).toBeGreaterThan(0);
    expect(found.filter(({ path }) => routePathProblem(path) !== null)).toEqual(
      [],
    );
  });
});

describe('readLazyRoutes', () => {
  it('lists only what routes load on demand', () => {
    expect(
      readLazyRoutes(
        `
        import { Home } from './Home';
        const helper = () => import('./NotARoute');
        const loadHub = () => import('./Hub').then(({ Hub }) => ({ Component: Hub }));
        export const UserRoutes: RouteType[] = [
          { path: paths.home, Component: Home },
          { path: paths.items, lazy: () => import('./Items').then(({ Items }) => ({ Component: Items })) },
          { path: paths.item, async lazy() { return { Component: (await import('../shared/Item')).Item }; } },
          { path: paths.hub, lazy: loadHub },
          { path: paths.hubAlias, lazy: loadHub },
          { path: paths.other, lazy: () => import('demo/Other') },
        ];
      `,
        'src/views/user/index.tsx',
      ),
    ).toEqual([
      'src/views/user/Items',
      'src/views/shared/Item',
      'src/views/user/Hub',
      'src/demo/Other',
    ]);
  });
});

describe('readRouteEntries', () => {
  it('names the page of every route, eager or on demand', () => {
    expect(
      readRouteEntries(`
        import { Home, type HomeProps } from './Home';
        import { Item as ItemPage } from './Item';
        import { Frame } from 'components/Frame';
        import { FramedPage } from './FramedPage';
        import { paths } from 'globals/paths';
        const loadHub = () => import('./Hub').then(({ Hub }) => ({ Component: Hub }));
        export const UserRoutes: RouteType[] = [
          { path: paths.home, Component: Home },
          // { path: paths.old, Component: Old },
          { path: paths.item, Component: ItemPage, handle: { header: false } },
          {
            path: paths.items,
            lazy: () => import('./Items').then(({ Items }) => ({ Component: Items })),
          },
          { path: paths.hub, lazy: loadHub },
          { path: paths.framed, element: <Frame wide><FramedPage /></Frame> },
          { path: '/literal', Component: Home },
        ];
      `),
    ).toEqual([
      { key: 'home', module: './Home' },
      { key: 'item', module: './Item' },
      { key: 'items', module: './Items' },
      { key: 'hub', module: './Hub' },
      { key: 'framed', module: './FramedPage' },
    ]);
  });

  it('looks into groups of routes', () => {
    expect(
      readRouteEntries(`
        import { Home } from './Home';
        import { Items } from './Items';
        export const UserRoutes = [
          {
            element: <Layout />,
            children: [
              { path: paths.home, Component: Home },
              { path: paths.items, Component: Items },
            ],
          },
        ];
      `),
    ).toEqual([
      { key: 'home', module: './Home' },
      { key: 'items', module: './Items' },
    ]);
  });
});
