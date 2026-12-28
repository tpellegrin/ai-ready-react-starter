import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type Page } from '@playwright/test';

/**
 * Routing uses hash URLs, so every in-app path is `<base>#<path>`. Relative
 * navigation keeps the configured base path (root or sub-path).
 */
export const gotoApp = (page: Page, path = '/') =>
  page.goto(path === '/' ? './' : `./#${path}`);

export const currentAppPath = (page: Page) =>
  new URL(page.url()).hash.replace(/^#/, '') || '/';

/**
 * Resolves once the page's motion has finished: two frames first (motion
 * started on mount), then every running animation or transition that has
 * an end, again until none are left (a reveal can start another).
 * Infinite ones (spinners) and paused ones are not waited for.
 */
export const settleMotion = (page: Page) =>
  page.evaluate(async () => {
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
    for (let round = 0; round < 10; round += 1) {
      const running = document
        .getAnimations()
        .filter(
          (animation) =>
            animation.playState === 'running' &&
            animation.effect?.getComputedTiming().endTime !== Infinity,
        );
      if (!running.length) return;
      await Promise.all(
        running.map((animation) => animation.finished.catch(() => undefined)),
      );
    }
  });

/**
 * axe violations of WCAG 2.2 A/AA plus axe best practices, measured once
 * motion has settled (mid-fade text fails contrast).
 */
export const axeViolations = async (page: Page) => {
  await settleMotion(page);
  const results = await new AxeBuilder({ page })
    .withTags([
      'wcag2a',
      'wcag2aa',
      'wcag21a',
      'wcag21aa',
      'wcag22aa',
      'best-practice',
    ])
    .analyze();
  return results.violations;
};

/**
 * What sticks out at the side, one line per area (WCAG 1.4.10, Reflow). The
 * document's own width does not tell: the layouts scroll inside
 * `data-app-scroller` elements and cut off what is too wide there. Drawings
 * that are cut off by their own container are fine; one pixel is rounding.
 */
export const tooWide = async (page: Page): Promise<string[]> => {
  await settleMotion(page);
  return page.evaluate(() =>
    Array.from(
      document.querySelectorAll(
        'html, [data-app-scroller], [role="dialog"], [role="alertdialog"]',
      ),
    ).flatMap((area) => {
      const { left, right } = area.getBoundingClientRect();
      const excess = Math.max(
        area.scrollWidth - area.clientWidth,
        right - window.innerWidth,
        -left,
      );
      if (excess <= 1) return [];
      // The innermost element that ends where the content ends.
      const end = left + area.clientLeft + area.scrollWidth;
      const widest =
        Array.from(area.querySelectorAll('*')).findLast(
          (element) =>
            Math.abs(element.getBoundingClientRect().right - end) <= 1,
        ) ?? area;
      const text = widest.textContent.trim().replace(/\s+/g, ' ');
      return [
        `${Math.round(excess)} px too wide: <${widest.localName}> "${text.slice(0, 40)}"`,
      ];
    }),
  );
};

/**
 * Fails on any axe violation (see axeViolations), and when something is
 * wider than the screen (see tooWide).
 */
export const expectNoA11yViolations = async (page: Page) => {
  const violations = await axeViolations(page);
  const wide = await tooWide(page);
  const summary = [
    ...violations.map(
      (violation) =>
        `${violation.id} (${violation.impact ?? 'n/a'}): ${violation.help}\n    ${violation.nodes
          .slice(0, 3)
          .map((node) => node.target.join(' '))
          .join('\n    ')}`,
    ),
    ...wide,
  ];
  // The ids lead the message: `pnpm verify` reports its first line.
  expect(
    summary,
    `accessibility violations: ${[...violations.map((v) => v.id), ...wide].join(', ')}`,
  ).toEqual([]);
};

/**
 * What nobody can scroll to, one line per area. The document and the stage
 * of the routes do not scroll, a `data-app-scroller` in them does: what is
 * taller than the window outside of one is lost.
 */
export const cutOff = async (page: Page): Promise<string[]> => {
  await settleMotion(page);
  return page.evaluate(() =>
    Array.from(
      document.querySelectorAll('html, body, .app-root, .routes-stage'),
    ).flatMap((area) => {
      const excess = area.scrollHeight - area.clientHeight;
      if (excess <= 1) return [];
      const last = Array.from(area.querySelectorAll('a, button, p')).at(-1);
      const text = last?.textContent.trim().replace(/\s+/g, ' ') ?? '';
      return [
        `${excess} px cut off at the bottom, down to "${text.slice(0, 40)}"`,
      ];
    }),
  );
};

/**
 * The page fits the narrowest screen without scrolling sideways, and people
 * can scroll to all of it in the window a desktop has at 400 % zoom. The
 * page stays that narrow.
 */
export const expectFitsSmallScreen = async (page: Page) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const wide = await tooWide(page);
  expect(wide, `at 320 px: ${wide.join(', ')}`).toEqual([]);
  await page.setViewportSize({ width: 320, height: 256 });
  const lost = await cutOff(page);
  expect(lost, `at 400 % zoom: ${lost.join(', ')}`).toEqual([]);
  await page.setViewportSize({ width: 320, height: 640 });
};

/**
 * Engine notices about deliberate markup, logged as errors on every page.
 * Exact messages only: anything else still fails the test.
 * - `interactive-widget` (index.html viewport): Chromium and Firefox on
 *   Android resize the layout for the on-screen keyboard with it; WebKit
 *   (Linux builds, iOS Safari) does not support it and says so.
 */
const ENGINE_NOTICES = [
  /^Viewport argument key "interactive-widget" not recognized and ignored\.$/,
];

/**
 * Every test fails on uncaught page errors and console errors, so runtime
 * problems cannot hide behind a passing assertion. Tests that provoke HTTP
 * errors on purpose allow Chromium's matching "Failed to load resource" logs
 * with `test.use({ allowedConsoleErrors: [/one pattern|another/] })`: one
 * pattern, because Playwright reads `[a, b]` there as `[value, options]`.
 */
export const test = base.extend<{
  allowedConsoleErrors: RegExp[];
  consoleErrors: string[];
}>({
  allowedConsoleErrors: [[], { option: true }],
  consoleErrors: [
    async ({ page, allowedConsoleErrors }, use) => {
      if (!Array.isArray(allowedConsoleErrors)) {
        throw new Error(
          'test.use({ allowedConsoleErrors: [a, b] }) does not reach the test: Playwright reads a second item as options. Join the patterns: [/a|b/].',
        );
      }
      const errors: string[] = [];
      page.on('pageerror', (error) =>
        errors.push(`pageerror: ${error.message}`),
      );
      page.on('console', (message) => {
        const text = message.text();
        if (
          message.type() === 'error' &&
          ![...ENGINE_NOTICES, ...allowedConsoleErrors].some((pattern) =>
            pattern.test(text),
          )
        ) {
          errors.push(`console: ${text}`);
        }
      });
      await use(errors);
      // The messages lead: `pnpm verify` reports the first line.
      expect(errors, `console errors: ${errors.join(' | ')}`).toEqual([]);
    },
    { auto: true },
  ],
});

/**
 * Flow steps ignore navigation while their slide transition runs (a
 * deliberate double-advance guard); wait until the layout reports it done.
 */
export const waitForRouteTransition = (page: Page) =>
  expect(page.locator('[data-transitioning]')).toHaveCount(0);

/** Where the header has no room for the navigation, a button opens it. */
export const openMenu = async (page: Page) => {
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) await menu.click();
};

/** A toast by its text (Radix also renders a hidden copy for announcements). */
export const toast = (page: Page, text: string) =>
  page.getByRole('region', { name: /Notifications/ }).getByText(text);

export { expect };

/**
 * Longest movement on the page (seconds): transitions of motion properties
 * (transform, position, size, opacity) and keyframe animations. Color and
 * shadow fades are not motion and are ignored. Runs in the page.
 */
export const longestMotion = () => {
  const MOTION =
    /^(all|transform|translate|scale|rotate|opacity|top|left|right|bottom|inset|margin.*|width|height)$/;
  const list = (value: string) => value.split(',').map((part) => part.trim());
  const seconds = (value: string) => parseFloat(value) || 0;
  return Math.max(
    0,
    ...Array.from(document.querySelectorAll('*')).map((element) => {
      const style = getComputedStyle(element);
      const properties = list(style.transitionProperty);
      const durations = list(style.transitionDuration);
      const delays = list(style.transitionDelay);
      const transition = Math.max(
        0,
        ...properties.map((property, index) =>
          MOTION.test(property)
            ? seconds(durations[index % durations.length] ?? '0') +
              seconds(delays[index % delays.length] ?? '0')
            : 0,
        ),
      );
      const animation =
        style.animationName === 'none'
          ? 0
          : Math.max(...list(style.animationDuration).map(seconds)) +
            Math.max(...list(style.animationDelay).map(seconds));
      return Math.max(transition, animation);
    }),
  );
};

/**
 * Waits until a flow step has fully settled: no slide in progress, no exiting
 * step left in the DOM.
 */
export const expectFlowSettled = async (page: Page) => {
  await waitForRouteTransition(page);
  await expect(page.locator('[data-center-phase="settled"]')).toHaveCount(1);
  await expect(page.locator('[data-overlay="exit"]')).toHaveCount(0);
};
