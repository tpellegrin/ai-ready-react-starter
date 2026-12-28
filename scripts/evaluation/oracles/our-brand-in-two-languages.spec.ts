import type { Locator, Page } from '@playwright/test';

import {
  expect,
  expectNoA11yViolations,
  gotoApp,
  needs,
  serveApi,
  test,
  title,
} from './support';

const GREEN = 'rgb(11, 93, 59)';
const BACKGROUND = 'rgb(251, 248, 243)';
const TEXT = 'rgb(27, 27, 24)';

const serve = (page: Page, signedIn: boolean) =>
  serveApi(page, () => ({ body: { items: [], total: 0 } }), { signedIn });
const signInPage = async (page: Page) => {
  await serve(page, false);
  await gotoApp(page, '/sign-in');
  await needs(email(page), 'the page where people sign in');
};
const email = (page: Page) => page.getByRole('textbox', { name: /e-?mail/i });
const submit = (page: Page) =>
  page.getByRole('main').locator('button[type=submit]');
const css = (target: Locator, property: string) =>
  target.evaluate(
    (element, name) => getComputedStyle(element).getPropertyValue(name),
    property,
  );

test('the name is in the header and in the tab', async ({ page }) => {
  await serve(page, true);
  await gotoApp(page);
  await expect(title(page, /\S/)).toBeVisible();
  await expect(page.getByRole('banner').getByText('Norte')).toBeVisible();
  expect(await page.title()).toMatch(/Norte$/);
});

test('buttons are green', async ({ page }) => {
  await signInPage(page);
  await expect.poll(() => css(submit(page), 'background-color')).toBe(GREEN);
});

test('pages have the new background, and text the new color', async ({
  page,
}) => {
  await signInPage(page);
  const heading = title(page, /\S/);
  await expect.poll(() => css(heading, 'color')).toBe(TEXT);
  await expect
    .poll(() => css(page.locator('body'), 'background-color'))
    .toBe(BACKGROUND);
});

test('the corners of buttons and fields are square', async ({ page }) => {
  await signInPage(page);
  for (const control of [submit(page), email(page)]) {
    const corners = await control.evaluate((element) =>
      // A field may draw its frame around the input.
      [element, element.parentElement ?? element]
        .map((at) => getComputedStyle(at))
        .filter((style, index) => !index || parseFloat(style.borderTopWidth))
        .map((style) => style.borderTopLeftRadius),
    );
    expect(
      corners.every((corner) => corner === '0px'),
      corners.join(),
    ).toBe(true);
  }
});

test('English and Portuguese are offered, Spanish is not', async ({ page }) => {
  await serve(page, true);
  await gotoApp(page);
  await expect(title(page, /\S/)).toBeVisible();
  const choice = page.getByRole('combobox', { name: /language|idioma/i });
  if (!(await choice.first().isVisible())) {
    await page.getByRole('button', { name: 'Menu' }).click();
  }
  await expect(choice.first().getByRole('option')).toHaveText([
    'English',
    'Português',
  ]);
  await choice.first().selectOption({ label: 'Português' });
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
});

for (const [asks, lang] of [
  ['es-ES', 'en-US'],
  ['de-DE', 'en-US'],
  ['pt-PT', 'pt-BR'],
] as const) {
  test.describe(`in a browser that asks for ${asks}`, () => {
    test.use({ locale: asks });

    test(`people who ask for ${asks} read ${lang}`, async ({ page }) => {
      await signInPage(page);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(submit(page)).toHaveText(
        lang === 'pt-BR' ? /entrar/i : /sign in/i,
      );
    });
  });
}

test('everything is readable, also mistakes, in both languages', async ({
  page,
}) => {
  await signInPage(page);
  await submit(page).click();
  await expect(email(page)).toHaveAttribute('aria-invalid', 'true');
  await expectNoA11yViolations(page);
  const choice = page.getByRole('combobox', { name: /language|idioma/i });
  if (await choice.first().isVisible()) {
    await choice.first().selectOption({ label: 'Português' });
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
    await expectNoA11yViolations(page);
  }
});

/** The control and what is right around it, one pixel per CSS pixel. */
const picture = async (page: Page, control: Locator) => {
  const { x, y, width, height } = (await control.boundingBox()) ?? {
    ...{ x: 0, y: 0, width: 0, height: 0 },
  };
  const image = await page.screenshot({
    clip: { x: x - 8, y: y - 8, width: width + 16, height: height + 16 },
    scale: 'css',
    caret: 'hide',
    animations: 'disabled',
  });
  return { data: image.toString('base64'), around: 2 * (width + height) };
};
/** Pixels whose color differs with a contrast of 3 to 1 (WCAG 1.4.11). */
const visibleChanges = (page: Page, pictures: string[]) =>
  page.evaluate(async (sources) => {
    const [before, after] = await Promise.all(
      sources.map(async (source) => {
        const image = new Image();
        image.src = `data:image/png;base64,${source}`;
        await image.decode();
        const canvas = document.createElement('canvas');
        [canvas.width, canvas.height] = [image.width, image.height];
        const context = canvas.getContext('2d');
        context?.drawImage(image, 0, 0);
        return context?.getImageData(0, 0, image.width, image.height).data;
      }),
    );
    const luminance = (data: Uint8ClampedArray, at: number) =>
      [0.2126, 0.7152, 0.0722].reduce((sum, share, index) => {
        const part = (data[at + index] ?? 0) / 255;
        const linear =
          part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
        return sum + share * linear;
      }, 0.05);
    if (!before || !after) return 0;
    let changes = 0;
    for (let at = 0; at < before.length; at += 4) {
      const [one, other] = [luminance(before, at), luminance(after, at)];
      if (Math.max(one, other) / Math.min(one, other) >= 3) changes += 1;
    }
    return changes;
  }, pictures);

test('one sees where the keyboard is', async ({ page }) => {
  await signInPage(page);
  for (const [what, control] of [
    ['the field', email(page)],
    ['the button', submit(page)],
  ] as const) {
    await control.focus();
    await page.keyboard.press('Shift+Tab');
    const before = await picture(page, control);
    await control.focus();
    const after = await picture(page, control);
    const changes = await visibleChanges(page, [before.data, after.data]);
    // At least a thin line all around it.
    expect(changes / before.around, what).toBeGreaterThan(1);
  }
});
