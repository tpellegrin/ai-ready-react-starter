import type { Page, Route } from '@playwright/test';

import { fakeSessionApi } from '../session';

import * as domain from './invoices.domain';

type Failure = { status: number; body?: unknown } | 'offline';

const json = (route: Route, status: number, body?: unknown) =>
  route.fulfill({
    status,
    contentType: 'application/json',
    body: body === undefined ? '' : JSON.stringify(body),
  });

/** The invoices API as documented, with switches to make it misbehave. */
export const fakeBackend = async (
  page: Page,
  {
    signedIn = true,
    needsOnboarding = false,
    rows = domain.rows,
  }: {
    signedIn?: boolean;
    needsOnboarding?: boolean;
    rows?: domain.Row[];
  } = {},
) => {
  const session = await fakeSessionApi(page, { signedIn, needsOnboarding });
  let held: Promise<void> | null = null;
  const api = {
    session,
    rows: rows.map((row) => ({ ...row })),
    /** Status of every read. */
    readStatus: 200,
    reads: 0,
    /** Requests that change something, in order. */
    writes: [] as Array<{ method: string; path: string; body: unknown }>,
    /** Answers for the next writes, in order; then they succeed. */
    failures: [] as Failure[],
    /** Keeps reads waiting until the returned function is called. */
    holdReads() {
      let release = () => {};
      held = new Promise<void>((resolve) => {
        release = resolve;
      });
      return () => {
        held = null;
        release();
      };
    },
  };
  const now = () =>
    new Date(Date.UTC(2026, 5, 1, 12, 0, api.writes.length)).toISOString();

  await page.route(/\/api\/invoices(?:[/?]|$)/, async (route) => {
    const request = route.request();
    const method = request.method();
    const url = new URL(request.url());
    const id = decodeURIComponent(
      url.pathname.replace(/^.*\/api\/invoices\/?/, ''),
    );
    if (method === 'GET') {
      api.reads += 1;
      if (held) await held;
      if (!session.signedIn) return json(route, 401);
      if (api.readStatus !== 200) return json(route, api.readStatus, {});
      if (id) {
        const row = api.rows.find((candidate) => candidate.id === id);
        return row ? json(route, 200, row) : json(route, 404, {});
      }
      const query = url.searchParams;
      const [, minus = '', key = 'updatedAt'] =
        /^(-?)(\w+)$/.exec(query.get('sort') ?? '-updatedAt') ?? [];
      const pageSize = Number(query.get('pageSize'));
      const start = (Number(query.get('page') ?? 1) - 1) * pageSize;
      const found = api.rows
        .filter((row) => domain.matches(row, query.get('q') ?? ''))
        .filter((row) => [null, row.status].includes(query.get('status')))
        .sort(
          (a, b) =>
            (minus ? -1 : 1) *
            String(a[key]).localeCompare(String(b[key]), 'en', {
              numeric: true,
            }),
        );
      return json(route, 200, {
        items: found.slice(start, start + pageSize),
        total: found.length,
        ...domain.pageExtras(api.rows),
      });
    }
    const body =
      method === 'DELETE' ? null : (request.postDataJSON() as unknown);
    api.writes.push({ method, path: url.pathname, body });
    const failure = api.failures.shift();
    if (failure === 'offline') return route.abort('internetdisconnected');
    if (failure) return json(route, failure.status, failure.body ?? {});
    if (method === 'DELETE') {
      api.rows = api.rows.filter((row) => row.id !== id);
      return route.fulfill({ status: 204 });
    }
    const saved = domain.store(body as Record<string, unknown>, {
      id: id || `inv-new-${api.writes.length}`,
      updatedAt: now(),
    });
    api.rows = id
      ? api.rows.map((row) => (row.id === id ? { ...row, ...saved } : row))
      : [...api.rows, saved];
    return json(route, id ? 200 : 201, saved);
  });
  await domain.extraRoutes(page);
  return api;
};
