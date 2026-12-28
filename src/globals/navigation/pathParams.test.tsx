/** @vitest-environment jsdom */
import { render, screen } from '@testing-library/react';
import { createHashRouter, RouterProvider } from 'react-router-dom';

import { buildPath, usePathParams } from './pathParams';
// starter:session-start
import { getSafeReturnTo } from './returnTo';
// starter:session-end

const DETAIL = '/items/:id';

const Detail = () => <p>id: {JSON.stringify(usePathParams(DETAIL).id)}</p>;
const open = (hash: string) => {
  window.location.hash = hash;
  render(
    <RouterProvider
      router={createHashRouter([
        { path: DETAIL, element: <Detail /> },
        { path: '*', element: <p>another page</p> },
      ])}
    />,
  );
};

describe('buildPath', () => {
  it('fills every parameter', () => {
    expect(buildPath(DETAIL, { id: 42 })).toBe('/items/42');
    expect(buildPath('/a/:first/b/:second', { first: 'x', second: 'y' })).toBe(
      '/a/x/b/y',
    );
  });

  it.each(['a/b', '..', '.', '?x=1#y', 'São Paulo 100%', '//evil.example'])(
    'round-trips the id %j through a hash URL to the same page',
    async (id) => {
      const path = buildPath(DETAIL, { id });
      // starter:session-start
      expect(
        getSafeReturnTo(`?returnTo=${encodeURIComponent(path)}`, [DETAIL]),
      ).toBe(path);
      // starter:session-end
      open(path);
      expect(
        await screen.findByText(`id: ${JSON.stringify(id)}`),
      ).toBeInTheDocument();
    },
  );

  it('refuses an empty value, which would open the list instead', () => {
    expect(() => buildPath(DETAIL, { id: '' })).toThrow(
      /needs a value for :id/,
    );
  });
});

describe('usePathParams', () => {
  it('survives malformed percent-encoding from a hand-edited URL', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    open('/items/%E0%A4%A');
    expect(await screen.findByText('id: "%E0%A4%A"')).toBeInTheDocument();
    warn.mockRestore();
  });

  it('explains a page rendered outside its route', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    window.location.hash = '/';
    const Wrong = () => <p>{usePathParams(DETAIL).id}</p>;
    render(
      <RouterProvider
        router={createHashRouter([
          { path: '*', element: <Wrong />, errorElement: <p>caught</p> },
        ])}
      />,
    );
    expect(screen.getByText('caught')).toBeInTheDocument();
    log.mockRestore();
  });
});
