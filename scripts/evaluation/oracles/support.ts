import type { Locator, Page, Request } from '@playwright/test';

import {
  currentAppPath,
  expect,
  expectNoA11yViolations,
  gotoApp,
  openMenu,
  test as base,
} from '../../../e2e/fixtures';
import { fakeSessionApi, signInWithForm } from '../../../e2e/session';

export {
  currentAppPath,
  expect,
  expectNoA11yViolations,
  gotoApp,
  openMenu,
  signInWithForm,
};

/**
 * What the oracles share. They were written from the briefs, look at a
 * built application from the outside, and know nothing about its code: any
 * solution of a brief can pass, whoever wrote it. Every `test` is one
 * expectation; its title is what the report shows.
 */
export const test = base.extend({
  // Requests that are refused on purpose, as Chromium and WebKit log them.
  allowedConsoleErrors: [
    /Failed to load resource|due to access control checks/,
  ],
});

/**
 * What an expectation is about has to be on the page. When it is not, the
 * capability is missing, which the report tells apart from one that is there
 * and does not work.
 */
export const needs = async (target: Locator, what: string) => {
  const isThere = await target
    .first()
    .waitFor({ state: 'visible', timeout: 8000 })
    .then(
      () => true,
      () => false,
    );
  test.skip(!isThere, `missing: ${what}`);
};

export type ApiRequest = {
  method: string;
  /** Without `/api`. */
  path: string;
  query: URLSearchParams;
  body: unknown;
};
export type Answer =
  | { status?: number; body?: unknown }
  /** The connection is lost. */
  | 'offline';

const read = (request: Request): ApiRequest => {
  const url = new URL(request.url());
  const hasBody = ['POST', 'PUT', 'PATCH'].includes(request.method());
  return {
    method: request.method(),
    path: decodeURIComponent(url.pathname.replace(/^.*?\/api/, '')),
    query: url.searchParams,
    body: hasBody ? (request.postDataJSON() as unknown) : null,
  };
};

/**
 * The backend of a brief: `answer` gets every request but those about the
 * session. Remembers what was asked, in order.
 */
export const serveApi = async (
  page: Page,
  answer: (request: ApiRequest) => Answer | Promise<Answer>,
  { signedIn = true }: { signedIn?: boolean } = {},
) => {
  const requests: ApiRequest[] = [];
  await page.route(/\/api\//, async (route) => {
    const request = read(route.request());
    requests.push(request);
    const result = session.signedIn
      ? await answer(request)
      : { status: 401, body: {} };
    if (result === 'offline') return route.abort('internetdisconnected');
    return route.fulfill({
      status: result.status ?? 200,
      json: result.body ?? {},
    });
  });
  // Registered last, so it is asked first.
  const session = await fakeSessionApi(page, { signedIn });
  return {
    session,
    requests,
    /** Requests that change something. */
    writes: () => requests.filter(({ method }) => method !== 'GET'),
  };
};

/** Keeps answers waiting until `open` is called. */
export const gate = () => {
  let open = () => {};
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { opened, open };
};

export const title = (page: Page, name: string | RegExp) =>
  page.getByRole('heading', { level: 1, name });

/** Once the start page is there: on a phone it is behind a button. */
export const navigationLink = async (page: Page, name: string) => {
  await expect(title(page, /\S/).first()).toBeVisible();
  await openMenu(page);
  return page.getByRole('navigation').getByRole('link', { name }).first();
};

/** Explained in words that belong to the field, for eyes and screen readers. */
export const expectExplained = async (field: Locator, text = /\S/) => {
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(field).toHaveAccessibleDescription(text);
};

/** Nothing sticks out sideways at 320 px (WCAG 1.4.10). */
export const expectFitsSmallScreen = async (page: Page) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const sizes = () =>
    page.evaluate(() =>
      Math.max(
        document.documentElement.scrollWidth,
        ...Array.from(
          document.querySelectorAll('main, body'),
          (element) => element.scrollWidth,
        ),
      ),
    );
  await expect.poll(sizes).toBeLessThanOrEqual(320);
};
