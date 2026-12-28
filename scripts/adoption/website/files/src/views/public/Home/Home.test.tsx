/** @vitest-environment jsdom */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { paths } from 'globals/paths';
import { renderApp } from 'test/app';

window.HTMLElement.prototype.scrollTo = vi.fn();

describe('Home page', () => {
  it('opens with the broken seat and leads to a price', async () => {
    renderApp({ initialPath: paths.index });
    const opening = await screen.findByRole('region', {
      name: 'Sat right through?',
    });
    expect(document.title).toMatch('New cane for old chairs · ');
    await userEvent.click(
      within(opening).getByRole('link', { name: 'Ask for a price' }),
    );
    expect(
      await screen.findByRole('heading', { level: 1, name: /cost/ }),
    ).toBeVisible();
  });

  it('says what each kind of seat costs', async () => {
    renderApp({ initialPath: paths.index });
    const kinds = await screen.findByRole('region', {
      name: 'Turn the chair over',
    });
    expect(within(kinds).getByText('R$4.50 a hole')).toBeVisible();
    expect(within(kinds).getByText('R$260 a seat')).toBeVisible();
  });
});
