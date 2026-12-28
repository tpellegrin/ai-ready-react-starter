/** @vitest-environment jsdom */
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { __entity__Db, __entity__Handlers } from 'features/__feature_path__/mocks';
import { buildPath } from 'globals/navigation/pathParams';
import { paths } from 'globals/paths';
import { server } from 'mocks/node';
import { renderApp } from 'test/app';
// gen:user-start
import { createFakeAuthAdapter, testUser } from 'test/auth';
// gen:user-end

window.HTMLElement.prototype.scrollTo = vi.fn();

describe('__Name__ page', () => {
  beforeEach(() => {
    __entity__Db.reset();
    server.use(...__entity__Handlers);
  });

  const open = (__param__: string) =>
    renderApp({
      // gen:user-start
      adapter: createFakeAuthAdapter({ user: testUser }),
      // gen:user-end
      initialPath: buildPath(paths.__key__, { __param__ }),
    });

  it('opens a record from its address, with the way back to the list', async () => {
    const user = userEvent.setup();
    const { router } = open('__feature_path__-07');
    expect(
      await screen.findByRole('heading', { level: 1, name: '__EntityTitle__ 07' }),
    ).toBeInTheDocument();
    expect(document.title).toMatch('__EntityTitle__ 07 · ');
    // The last one: the navigation may link the list, too.
    const back = screen
      .getAllByRole('link', { name: '__listTitleText__' })
      .at(-1);
    await user.click(back ?? document.body);
    await waitFor(() =>
      expect(router().state.location.pathname).toBe(paths.__listKey__),
    );
  });

  it.each(['no-such-id', '..', 'a/b?c#d', '%'])(
    'says that "%s" does not exist',
    async (id) => {
      open(id);
      expect(
        await screen.findByRole('heading', {
          level: 1,
          name: "This __entity_title__ doesn't exist",
        }),
      ).toBeInTheDocument();
    },
  );
});
