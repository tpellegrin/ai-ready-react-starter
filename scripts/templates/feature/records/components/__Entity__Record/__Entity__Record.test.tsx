/** @vitest-environment jsdom */
import {
  screen,
  // gen:write-start
  waitFor,
  within,
  // gen:write-end
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { injectFault } from 'mocks/faults';
import { server } from 'mocks/node';
import { renderWithProviders } from 'test/utils';

import { __entity__Db, __entity__Handlers } from '../../mocks';

import { __Entity__Record } from './index';

const open = (id = '__feature_path__-07') => {
  const user = userEvent.setup();
  // gen:delete-start
  const onDeleted = vi.fn();
  // gen:delete-end
  renderWithProviders(
    <__Entity__Record
      id={id}
      back={{ to: '/', label: 'List' }}
      // gen:delete-start
      onDeleted={onDeleted}
      // gen:delete-end
    />,
    { route: '/' },
  );
  return {
    user,
    // gen:delete-start
    onDeleted,
    // gen:delete-end
  };
};
const heading = (name: string) =>
  screen.findByRole('heading', { level: 1, name });

describe('__Entity__Record', () => {
  beforeEach(() => {
    __entity__Db.reset();
    server.use(...__entity__Handlers);
  });

  it('shows the record with a link to its list', async () => {
    open();
    expect(await heading('__EntityTitle__ 07')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'List' })).toHaveAttribute(
      'href',
      '/',
    );
    expect(screen.getByRole('definition')).toHaveTextContent('Mar 7, 2026');
  });

  it('tells a missing record from a failed load', async () => {
    open('nope');
    expect(
      await heading("This __entity_title__ doesn't exist"),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('recovers from a failed load with "Try again"', async () => {
    injectFault('__feature__.record');
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await heading('__EntityTitle__ 07')).toBeInTheDocument();
  });
  // gen:write-start

  it('shows what was saved and returns focus to the button', async () => {
    const { user } = open();
    await heading('__EntityTitle__ 07');
    const edit = screen.getByRole('button', { name: 'Edit' });
    await user.click(edit);
    const dialog = within(
      await screen.findByRole('dialog', { name: 'Edit __entity_title__' }),
    );
    const name = dialog.getByRole('textbox', { name: 'Name' });
    expect(name).toHaveValue('__EntityTitle__ 07');
    await user.clear(name);
    await user.type(name, 'Renamed{Enter}');

    expect(await heading('Renamed')).toBeInTheDocument();
    expect(await screen.findByText('Changes saved')).toBeInTheDocument();
    await waitFor(() => expect(edit).toHaveFocus());
  });
  // gen:write-end
  // gen:delete-start

  it('asks before deleting, and keeps asking when it fails', async () => {
    const { user, onDeleted } = open();
    await heading('__EntityTitle__ 07');
    injectFault('__feature__.delete');
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = within(await screen.findByRole('alertdialog'));
    expect(dialog.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    const confirm = dialog.getByRole('button', { name: 'Delete' });
    await user.click(confirm);
    expect(await dialog.findByRole('alert')).toBeInTheDocument();
    expect(onDeleted).not.toHaveBeenCalled();

    await user.click(confirm);
    await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
    expect(__entity__Db.find('__feature_path__-07')).toBeUndefined();
  });
  // gen:delete-end
});
