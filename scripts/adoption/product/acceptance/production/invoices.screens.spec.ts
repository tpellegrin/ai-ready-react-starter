import type { Page } from '@playwright/test';

import { expect, gotoApp, test, tooWide } from '../fixtures';

import { fakeBackend } from './invoices.backend';
import * as domain from './invoices.domain';

/**
 * The pages as people see them, for a person to look at: written to
 * reports/screens (`pnpm adopt:check --scenario product` copies them to
 * reports/adoption/product). Checked here is only that nothing sticks out
 * sideways, in the longest language, on every size.
 */
const SIZES = {
  phone: { width: 390, height: 844 },
  tablet: { width: 768, height: 1024 },
  desktop: { width: 1280, height: 800 },
  wide: { width: 1920, height: 1080 },
};
const latest = domain.rows.at(-1) as domain.Row;

const PAGES: Record<string, (page: Page) => Promise<void>> = {
  list: async (page) => {
    await gotoApp(page, '/invoices');
    await expect(page.getByRole('rowheader')).toHaveCount(10);
  },
  record: async (page) => {
    await gotoApp(page, `/invoices/${latest.id}`);
    await expect(
      page.getByRole('heading', { level: 1, name: domain.titleOf(latest) }),
    ).toBeVisible();
  },
  form: async (page) => {
    await gotoApp(page, '/invoices');
    await expect(page.getByRole('rowheader')).toHaveCount(10);
    // The only button of the list's toolbar, whatever the language.
    await page.locator('main section button').first().click();
    const dialog = page.getByRole('dialog');
    await dialog.locator('button[type=submit]').click();
    await expect(dialog.locator('[aria-invalid=true]').first()).toBeFocused();
  },
};

for (const [name, open] of Object.entries(PAGES)) {
  for (const locale of ['en-US', 'pt-BR']) {
    test(`${name} in ${locale}`, async ({ page, isMobile }, { project }) => {
      await page.addInitScript(
        (lang) => localStorage.setItem('app.lang', lang),
        locale,
      );
      await fakeBackend(page);
      await page.route(/\/attachments$/, (route) =>
        route.fulfill({
          json: [
            {
              id: 'file-1',
              name: 'signed-agreement.pdf',
              size: 184_320,
              uploadedAt: '2026-03-12T14:05:00.000Z',
            },
          ],
        }),
      );
      // An emulated phone keeps the page's height when the window grows later.
      if (isMobile) await page.setViewportSize(SIZES.phone);
      await open(page);
      for (const [size, viewport] of Object.entries(SIZES)) {
        if (isMobile && size !== 'phone') continue;
        await page.setViewportSize(viewport);
        expect(await tooWide(page)).toEqual([]);
        await page.screenshot({
          path: `reports/screens/${project.name}/${name}-${size}-${locale}.png`,
        });
      }
    });
  }
}
