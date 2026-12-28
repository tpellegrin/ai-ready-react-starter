/** @vitest-environment jsdom */
import { screen } from '@testing-library/react';

import { paths } from 'globals/paths';
import { renderApp } from 'test/app';
// gen:session-start
import { createFakeAuthAdapter } from 'test/auth';
// gen:session-end

window.HTMLElement.prototype.scrollTo = vi.fn();

describe('__Name__ page', () => {
  it('is registered at paths.__key__ for everyone', async () => {
    renderApp({ initialPath: paths.__key__ });
    expect(
      await screen.findByRole('heading', { level: 1, name: '__title__' }),
    ).toBeInTheDocument();
    expect(document.title).toMatch('__title__ · ');
  });
  // gen:session-start

  it('opens although the session check never answers', async () => {
    const adapter = createFakeAuthAdapter();
    adapter.restoreSession.mockReturnValue(new Promise(() => undefined));
    renderApp({ adapter, initialPath: paths.__key__ });
    expect(
      await screen.findByRole('heading', { level: 1, name: '__title__' }),
    ).toBeInTheDocument();
  });
  // gen:session-end
});
