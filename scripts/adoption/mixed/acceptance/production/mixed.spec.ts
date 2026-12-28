import type { Page } from '@playwright/test';

import {
  currentAppPath,
  expect,
  expectNoA11yViolations,
  gotoApp,
  openMenu,
  test,
} from '../fixtures';
import { signInWithForm } from '../session';

import { fakeBackend } from './invoices.backend';

/**
 * A help page for everyone beside invoices of whoever is signed in, on a
 * real build. Written by hand from what people may and may not see, not
 * from the templates: `pnpm adopt:check --scenario mixed` runs it on
 * untouched generated pages.
 */
test.use({
  allowedConsoleErrors: [
    /Failed to load resource: the server responded with a status of 401/,
  ],
});

const heading = (page: Page, name: string) =>
  page.getByRole('heading', { level: 1, name });
const invoice = (page: Page, name: string) =>
  page.getByRole('rowheader', { name });

/** Everything the page has shown so far, even for a single frame. */
const recordTexts = async (page: Page) => {
  await page.addInitScript(() => {
    const texts: string[] = [];
    Object.assign(window, { texts });
    new MutationObserver(() => {
      texts.push(document.querySelector<HTMLElement>('#root')?.innerText ?? '');
    }).observe(document, {
      characterData: true,
      childList: true,
      subtree: true,
    });
  });
  const read = (clear: boolean) =>
    page.evaluate((isLast) => {
      const { texts } = window as unknown as { texts: string[] };
      const all = texts.join('\n');
      if (isLast) texts.length = 0;
      return all;
    }, clear);
  return { shown: () => read(false), forget: () => read(true) };
};

test('nobody waits for a slow session check on public pages; private ones show nothing before it', async ({
  page,
}) => {
  const api = await fakeBackend(page);
  let release = () => {};
  const answered = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/session', async (route) => {
    await answered;
    await route.fallback();
  });
  const texts = await recordTexts(page);

  await gotoApp(page);
  await openMenu(page);
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Help' })
    .click();
  await expect(heading(page, 'Help')).toBeFocused();
  await expectNoA11yViolations(page);

  await gotoApp(page, '/invoices');
  await expect(heading(page, 'Help')).toBeHidden();
  await expect(page.getByText('Loading…')).toBeVisible();
  // Neither the page nor a sign-in form for someone who is signed in.
  expect(await texts.shown()).not.toMatch(/Invoices|Order \d|Password/);
  expect(api.reads).toBe(0);

  release();
  await expect(invoice(page, 'Order 23')).toBeVisible();
  expect(await texts.shown()).not.toMatch(/Password/);
});

test('a direct visit to a private page shows nothing of it before signing in, then opens it', async ({
  page,
}) => {
  const api = await fakeBackend(page, { signedIn: false });
  const texts = await recordTexts(page);
  await gotoApp(page, '/invoices?q=order+1');
  await expect(heading(page, 'Sign in')).toBeVisible();
  expect(await texts.shown()).not.toMatch(/Invoices|Order \d/);
  expect(api.reads).toBe(0);

  await signInWithForm(page);
  await expect(invoice(page, 'Order 19')).toBeVisible();
  expect(currentAppPath(page)).toBe('/invoices?q=order+1');
});

test('the next person in the same browser sees nothing of the one before', async ({
  page,
}) => {
  const api = await fakeBackend(page);
  const texts = await recordTexts(page);
  await gotoApp(page, '/invoices');
  await expect(invoice(page, 'Order 23')).toBeVisible();

  await openMenu(page);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(heading(page, 'Sign in')).toBeVisible();
  await gotoApp(page, '/help');
  await expect(heading(page, 'Help')).toBeVisible();
  await expect(page.getByText(/Order \d/)).toHaveCount(0);

  // Somebody else signs in, from the public page.
  await texts.forget();
  api.rows = [
    {
      id: 'inv-b',
      name: 'For Bea',
      status: 'active',
      updatedAt: '2026-04-01T09:30:00.000Z',
    },
  ];
  const loadThem = api.holdReads();
  await openMenu(page);
  await page.getByRole('link', { name: 'Sign in' }).click();
  await signInWithForm(page);
  await expect(heading(page, 'Dashboard')).toBeVisible();
  await gotoApp(page, '/invoices');
  await expect(page.getByText('Loading invoices…')).toBeVisible();
  loadThem();
  await expect(invoice(page, 'For Bea')).toBeVisible();
  expect(await texts.shown()).not.toMatch(/Order \d/);
});
