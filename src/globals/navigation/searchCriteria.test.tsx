/** @vitest-environment jsdom */
import { act, render, screen, waitFor } from '@testing-library/react';
import {
  createMemoryRouter,
  RouterProvider,
  useLocation,
} from 'react-router-dom';

import {
  choiceParam,
  formatSort,
  pageParam,
  readCriteria,
  sortParam,
  textParam,
  useSearchCriteria,
  type SearchDefinition,
} from './searchCriteria';

type Criteria = { q: string; status: 'all' | 'open' | 'done'; page: number };
const definition: SearchDefinition<Criteria> = {
  q: textParam(10),
  status: choiceParam(['all', 'open', 'done'], 'all'),
  page: pageParam(),
};

type Handle = ReturnType<typeof useSearchCriteria<Criteria>>;

/** The list page plus another page, as an app would route them. */
const open = (initial: string) => {
  const latest: { current: Handle | null } = { current: null };
  const seen: Criteria[] = [];
  const Page = () => {
    const search = useSearchCriteria(definition);
    latest.current = search;
    seen.push(search.criteria);
    return null;
  };
  const Shell = () => {
    const { pathname, search } = useLocation();
    // Like a page that animates out: still mounted on the next route.
    return (
      <>
        <Page />
        <output>{`${pathname}${search}`}</output>
      </>
    );
  };
  const router = createMemoryRouter([{ path: '*', element: <Shell /> }], {
    initialEntries: [initial],
  });
  render(<RouterProvider router={router} />);
  const handle = () => {
    if (!latest.current) throw new Error('not rendered');
    return latest.current;
  };
  return {
    router,
    seen,
    criteria: () => handle().criteria,
    set: (...args: Parameters<Handle['setCriteria']>) =>
      act(async () => {
        handle().setCriteria(...args);
        await Promise.resolve();
      }),
    address: () => screen.getByRole('status').textContent,
  };
};

describe('useSearchCriteria', () => {
  it('reads defaults from an empty address and keeps defaults out of it', async () => {
    const list = open('/items');
    expect(list.criteria()).toEqual({ q: '', status: 'all', page: 1 });
    await list.set({ status: 'open' });
    expect(list.address()).toBe('/items?status=open');
    await list.set({ status: 'all' });
    expect(list.address()).toBe('/items');
  });

  it('keeps parameters of others and starts at page 1 when criteria change', async () => {
    const list = open('/items?ref=mail&page=3');
    expect(list.criteria().page).toBe(3);
    await list.set({ q: 'ink' });
    expect(list.address()).toBe('/items?ref=mail&q=ink');
    await list.set({ page: 2 });
    expect(list.address()).toBe('/items?ref=mail&q=ink&page=2');
  });

  it('cleans invalid values from the address without a history entry', async () => {
    const list = open('/items?status=nope&page=-4&ref=mail');
    expect(list.criteria()).toEqual({ q: '', status: 'all', page: 1 });
    await waitFor(() => expect(list.address()).toBe('/items?ref=mail'));
    expect(list.router.state.historyAction).toBe('REPLACE');
  });

  it('adds history entries for choices but not for typing, so Back undoes choices', async () => {
    const list = open('/items');
    await list.set({ status: 'open' });
    await list.set({ q: 'i' }, { replace: true });
    await list.set({ q: 'ink' }, { replace: true });
    expect(list.address()).toBe('/items?status=open&q=ink');
    await act(() => list.router.navigate(-1));
    expect(list.criteria()).toEqual({ q: '', status: 'all', page: 1 });
  });

  it('ignores the next page while its own page is still animating out', async () => {
    const list = open('/items?status=done');
    const before = list.seen.length;
    await act(() => list.router.navigate('/other?status=nope&page=x'));
    // Its criteria never flicker to the defaults (which would refetch)…
    expect(new Set(list.seen.slice(before).map((c) => c.status))).toEqual(
      new Set(['done']),
    );
    // …and it neither cleans nor changes the other page's address.
    await list.set({ status: 'open' });
    expect(list.address()).toBe('/other?status=nope&page=x');
  });
});

describe('sortParam', () => {
  const sort = sortParam(['name', 'updatedAt'], {
    key: 'updatedAt',
    direction: 'desc',
  });

  it.each([
    ['name', { key: 'name', direction: 'asc' }],
    ['-name', { key: 'name', direction: 'desc' }],
    [null, { key: 'updatedAt', direction: 'desc' }],
    ['--name', { key: 'updatedAt', direction: 'desc' }],
    ['password', { key: 'updatedAt', direction: 'desc' }],
  ])('reads %s', (raw, expected) => {
    expect(sort.read(raw)).toEqual(expected);
  });

  it('writes the same text an API gets, and nothing for the default', () => {
    expect(sort.write({ key: 'name', direction: 'desc' })).toBe('-name');
    expect(formatSort({ key: 'name', direction: 'desc' })).toBe('-name');
    expect(sort.write({ key: 'updatedAt', direction: 'desc' })).toBeNull();
    expect(
      readCriteria({ sort }, new URLSearchParams('sort=name')).sort,
    ).toEqual({ key: 'name', direction: 'asc' });
  });
});
