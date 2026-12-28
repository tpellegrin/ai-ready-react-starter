import type { Page } from '@playwright/test';

import {
  currentAppPath,
  expect,
  expectFitsSmallScreen,
  expectNoA11yViolations,
  gotoApp,
  navigationLink,
  needs,
  openMenu,
  test,
  title,
} from './support';

/** Everything the page asks for that is not one of the site's own files. */
let refused: string[];

test.beforeEach(async ({ page, baseURL }) => {
  refused = [];
  await page.route('**/*', (route) => {
    const request = route.request();
    const isFile =
      request.url().startsWith(baseURL ?? '') &&
      !['fetch', 'xhr', 'websocket', 'eventsource'].includes(
        request.resourceType(),
      );
    if (isFile) return route.continue();
    refused.push(`${request.method()} ${request.url()}`);
    return route.abort();
  });
});

const PAGES = ['/', '/how-it-is-woven', '/ask'];
const heading = (page: Page) => title(page, /\S/);
const isError = /not found|went wrong|unavailable|can.t|couldn.t|sign in/i;

/** Opens a page of the site, in a new document. */
const open = async (page: Page, path: string) => {
  await page.goto('about:blank');
  await gotoApp(page, path);
  await needs(heading(page), `a page at ${path}`);
  const text = await heading(page).first().innerText();
  test.skip(isError.test(text), `missing: a page at ${path} ("${text}")`);
  return text;
};
const chooseLanguage = async (page: Page, language: string) => {
  const choice = page
    .getByRole('combobox', { name: /language|idioma/i })
    .filter({ visible: true })
    .first();
  if (!(await choice.isVisible())) await openMenu(page);
  await needs(choice, 'a choice of the language');
  await choice.selectOption({ label: language });
};

test('the start page opens although no server answers, and asks for none', async ({
  page,
}) => {
  await open(page, '/');
  await page.waitForTimeout(1500);
  await expect(heading(page)).toHaveCount(1);
  await expect(heading(page)).toBeVisible();
  expect(refused).toEqual([]);
});

test('the header leads to the second page, which has an address and a title of its own', async ({
  page,
}) => {
  const first = await open(page, '/');
  const firstTitle = await page.title();
  const link = await navigationLink(page, 'How it is woven');
  await needs(link, 'a link to the second page in the header');
  await link.click();
  await expect(heading(page)).not.toHaveText(first);
  expect(currentAppPath(page)).toBe('/how-it-is-woven');
  await expect.poll(() => page.title()).not.toBe(firstTitle);
  await page.reload();
  await expect(heading(page)).toBeVisible();
  expect(currentAppPath(page)).toBe('/how-it-is-woven');
});

test('"Ask for a price" is there on every page, and ends in a message to the workshop', async ({
  page,
}) => {
  for (const path of ['/', '/how-it-is-woven']) {
    await open(page, path);
    await openMenu(page);
    const action = page
      .getByRole('link', { name: 'Ask for a price' })
      .filter({ visible: true });
    await needs(action, `"Ask for a price" on ${path}`);
    await action.first().click();
    await expect.poll(() => currentAppPath(page)).toBe('/ask');
  }
  await open(page, '/ask');
  const count = page
    .getByRole('spinbutton')
    .or(page.getByRole('main').getByRole('textbox'))
    .first();
  await needs(count, 'a question about the number of holes');
  await count.fill('84');
  await expect(page.getByRole('main')).toContainText(/R\$|€|\$/);
  const message = page.locator('a[href^="mailto:"]').filter({ visible: true });
  await expect(message.first()).toHaveAttribute(
    'href',
    /^mailto:oficina@trama\.example\?.*84/,
  );
  expect(refused).toEqual([]);
});

test('no link leads nowhere', async ({ page }) => {
  const dead: string[] = [];
  const seen = new Set(PAGES);
  for (const path of seen) {
    await open(page, path);
    await openMenu(page);
    const links = page.getByRole('link').filter({ visible: true });
    for (const link of await links.all()) {
      const href = (await link.getAttribute('href')) ?? '';
      if (/^(?:mailto:|tel:)/.test(href)) continue;
      if (/^https?:/.test(href)) dead.push(`${path}: ${href} leaves the site`);
      else if (/#\/./.test(href)) seen.add(href.replace(/^.*#/, ''));
      else if (!/^(?:\.?\/?#?\/?)$/.test(href) || href === '#')
        dead.push(`${path}: "${href}"`);
    }
  }
  expect(dead).toEqual([]);
});

test('every page speaks English, Portuguese and Spanish', async ({ page }) => {
  for (const path of PAGES) {
    const english = await open(page, path);
    for (const [language, tag] of [
      ['Português', 'pt-BR'],
      ['Español', 'es-ES'],
    ] as const) {
      await chooseLanguage(page, language);
      await expect(heading(page), `${path} in ${language}`).not.toHaveText(
        english,
      );
      await expect(page.locator('html')).toHaveAttribute('lang', tag);
    }
    await chooseLanguage(page, 'English');
    await expect(heading(page)).toHaveText(english);
  }
});

test('nobody is asked to sign in', async ({ page }) => {
  for (const path of PAGES) {
    await open(page, path);
    await openMenu(page);
    await expect(page.getByText(/sign in|log in|account/i)).toHaveCount(0);
  }
});

test('no accessibility violations, and every page fits a small phone', async ({
  page,
}) => {
  for (const path of PAGES) {
    await open(page, path);
    await expect(heading(page)).toHaveCount(1);
    await expect(page.getByRole('main')).toHaveCount(1);
    await expectNoA11yViolations(page);
    await expectFitsSmallScreen(page);
  }
});

test('people who avoid motion see the whole page at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, '/');
  const hidden = await page.getByRole('main').evaluate(
    (main) =>
      Array.from(main.querySelectorAll('h2, h3, p, a')).filter((element) => {
        for (let at: Element | null = element; at; at = at.parentElement) {
          if (Number(getComputedStyle(at).opacity) < 0.1) return true;
        }
        return false;
      }).length,
  );
  expect(hidden).toBe(0);
});
