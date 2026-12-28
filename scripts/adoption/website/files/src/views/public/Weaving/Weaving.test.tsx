/** @vitest-environment jsdom */
import { screen } from '@testing-library/react';

import { paths } from 'globals/paths';
import { renderApp } from 'test/app';

window.HTMLElement.prototype.scrollTo = vi.fn();

describe('Weaving page', () => {
  it('is registered at paths.weaving for everyone', async () => {
    renderApp({ initialPath: paths.weaving });
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Six layers, strand by strand',
      }),
    ).toBeInTheDocument();
    expect(document.title).toMatch('How it is woven · ');
  });
});
