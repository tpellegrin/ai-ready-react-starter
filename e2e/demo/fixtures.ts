import type { Page } from '@playwright/test';

/** Signs in through storage once per test (skips the UI). */
export const seedDemoSession = (
  page: Page,
  { email = 'e2e@example.com', needsOnboarding = false } = {},
) =>
  page.addInitScript(
    ({ email, needsOnboarding }) => {
      // Init scripts also run in about:blank, where storage is not available.
      if (location.protocol === 'about:') return;
      if (sessionStorage.getItem('e2e.seeded')) return;
      sessionStorage.setItem('e2e.seeded', '1');
      localStorage.setItem(
        'starter.demo.session',
        JSON.stringify({
          id: `demo:${email}`,
          email,
          name: 'Demo User',
          needsOnboarding,
        }),
      );
      if (!needsOnboarding) {
        localStorage.setItem('starter.demo.onboarded', JSON.stringify([email]));
      }
    },
    { email, needsOnboarding },
  );

/** Makes the next request to a mock endpoint fail (500). */
export const injectMockFault = (page: Page, fault: string) =>
  page.evaluate((name) => {
    const current = sessionStorage.getItem('starter.mocks.faults');
    sessionStorage.setItem(
      'starter.mocks.faults',
      current ? `${current},${name}` : name,
    );
  }, fault);
