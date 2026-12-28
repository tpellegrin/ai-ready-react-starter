import { buildPath, usePathParams } from 'globals/navigation/pathParams';
import { Redirect } from 'globals/navigation/Redirect';
import type { RouteType } from 'globals/types';

/** In your product: `paths` in src/globals/paths.ts, old addresses included. */
const paths = {
  items: '/items',
  itemDetail: '/items/:id',
  oldItems: '/things',
  oldItemDetail: '/things/:id',
} as const;

const MovedItem = () => {
  const { id } = usePathParams(paths.oldItemDetail);
  return <Redirect to={buildPath(paths.itemDetail, { id })} />;
};

/** Entries for the route table of the group, src/views/<group>/index.tsx. */
export const movedRoutes: RouteType[] = [
  { path: paths.oldItems, element: <Redirect to={paths.items} /> },
  { path: paths.oldItemDetail, element: <MovedItem /> },
];
