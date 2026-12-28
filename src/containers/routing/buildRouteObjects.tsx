import type { ComponentType, ReactNode } from 'react';
import type { RouteObject } from 'react-router-dom';

import { CenterTransitionShell } from 'containers/Layouts/Shells/CenterTransitionShell';
import { AnimatedOutlet } from 'containers/RouteTransitions/AnimatedOutlet';
import { Redirect } from 'globals/navigation/Redirect';
import type { RouteType } from 'globals/types';
import { AppLoading } from 'views/system/AppLoading';
import { ErrorPage, StepErrorPage } from 'views/system/ErrorPage';

const FLOW_PREFIX = '/flow/';

/**
 * A lazy route gets its error boundary from the loaded module, not as a
 * static property: if the import itself fails on the first load (e.g. a
 * deploy removed the chunk), React Router keeps showing HydrateFallback when
 * the failing route owns the boundary. Without one, the parent boundary
 * renders ErrorPage (with its "reload" action for outdated chunks).
 */
const withErrorBoundary =
  (lazy: NonNullable<RouteType['lazy']>, ErrorBoundary: ComponentType) =>
  async () => ({ ...(await lazy()), ErrorBoundary });

const toRouteObject = (
  route: RouteType,
  at: { index: true } | { path: string },
  ErrorBoundary: ComponentType = ErrorPage,
): RouteObject => {
  const content = route.lazy
    ? { lazy: withErrorBoundary(route.lazy, ErrorBoundary) }
    : {
        ...(route.Component
          ? { Component: route.Component }
          : { element: route.element }),
        ErrorBoundary,
      };
  return 'index' in at
    ? { index: true, ...content }
    : { path: at.path, ...content };
};

/**
 * Builds the React Router tree for one route group:
 * - Non-flow routes render inside AnimatedOutlet (fade transitions).
 * - Routes under /flow/ render inside CenterTransitionShell (LTR/RTL slides).
 * - `unknownRoute` renders for any path the group does not define; `null`
 *   when another router takes over there.
 * - "/" is never an empty page: without a page of its own it leads to the
 *   first flow step, or is one more unknown path.
 */
export const buildRouteObjects = (
  routes: readonly RouteType[],
  unknownRoute: ReactNode,
): RouteObject[] => {
  const flowRoutes = routes.filter((r) => r.path.startsWith(FLOW_PREFIX));
  const pageRoutes = routes.filter((r) => !r.path.startsWith(FLOW_PREFIX));

  const pageChildren: RouteObject[] = pageRoutes.map((route) =>
    toRouteObject(
      route,
      route.path === '/' ? { index: true } : { path: route.path },
    ),
  );

  if (!pageRoutes.some((route) => route.path === '/')) {
    const firstStep = flowRoutes[0]?.path;
    pageChildren.unshift({
      index: true,
      element:
        unknownRoute && firstStep ? <Redirect to={firstStep} /> : unknownRoute,
      ErrorBoundary: ErrorPage,
    });
  }

  const flowChildren: RouteObject[] = flowRoutes.map((route) =>
    toRouteObject(
      route,
      { path: route.path.slice(FLOW_PREFIX.length) },
      StepErrorPage,
    ),
  );

  return [
    {
      path: '/',
      Component: AnimatedOutlet,
      ErrorBoundary: ErrorPage,
      // Shown while a lazy route needed for the first render is loading.
      HydrateFallback: AppLoading,
      children: [
        ...pageChildren,
        ...(flowChildren.length
          ? [
              {
                path: 'flow',
                Component: CenterTransitionShell,
                ErrorBoundary: ErrorPage,
                children: flowChildren,
              },
            ]
          : []),
        { path: '*', element: unknownRoute },
      ],
    },
  ];
};
