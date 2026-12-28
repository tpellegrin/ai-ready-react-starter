// starter:session-start
import { matchesAnyPattern } from 'globals/navigation/returnTo';
// starter:session-end

import { routeTable } from './routeTable';

describe('route table', () => {
  // starter:session-start
  /**
   * The address decides whether a page is public, so a pattern that covers a
   * page of the other side would hide it in some session states.
   */
  it('public pages and the pages of the session groups never share an address', () => {
    const { public: publicRoutes = [], ...groups } = routeTable;
    const publicPatterns = publicRoutes.map(({ path }) => path);
    const sessionPatterns = Object.values(groups)
      .flat()
      .map((route) => route?.path ?? '');

    expect(
      publicPatterns.filter((path) => matchesAnyPattern(path, sessionPatterns)),
    ).toEqual([]);
    expect(
      sessionPatterns.filter((path) => matchesAnyPattern(path, publicPatterns)),
    ).toEqual([]);
  });

  // starter:session-end
  it('a group defines each address once', () => {
    for (const [group, routes] of Object.entries(routeTable)) {
      const paths = (routes ?? []).map(({ path }) => path);
      expect({ group, paths: [...new Set(paths)] }).toEqual({ group, paths });
    }
  });
});
