/** @vitest-environment jsdom */
import {
  screen,
  waitFor,
  // gen:write-start
  within,
  // gen:write-end
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useState } from 'react';

import { appConfig } from 'config';
import { readCriteria } from 'globals/navigation/searchCriteria';
import { injectFault } from 'mocks/faults';
import { server } from 'mocks/node';
import { renderWithProviders } from 'test/utils';

import { __entity__Db, __entity__Handlers } from '../../mocks';
import { __entity__Search, type __Entity__Criteria } from '../../model';

import { __Feature__Collection } from './index';

const url = `${appConfig.apiBaseUrl}/__feature_path__`;

/** Keeps the criteria the way a page does, without an address. */
const Page = ({ initial }: { initial: Partial<__Entity__Criteria> }) => {
  const [criteria, setCriteria] = useState({
    ...readCriteria(__entity__Search, new URLSearchParams()),
    ...initial,
  });
  return (
    <__Feature__Collection
      criteria={criteria}
      onCriteriaChange={(patch) =>
        setCriteria((current) => ({ ...current, page: 1, ...patch }))
      }
    />
  );
};

const open = (initial: Partial<__Entity__Criteria> = {}) => {
  const user = userEvent.setup();
  renderWithProviders(<Page initial={initial} />, { route: '/' });
  return user;
};
const rowNames = () =>
  screen.getAllByRole('rowheader').map((cell) => cell.textContent);

describe('__Feature__Collection', () => {
  beforeEach(() => {
    // Also registered in src/mocks/handlers.ts; kept here so the test is
    // self-contained.
    __entity__Db.reset();
    server.use(...__entity__Handlers);
  });

  it('pages through the records, most recent first', async () => {
    const user = open();
    expect(await screen.findByText('23 in total')).toBeInTheDocument();
    expect(rowNames()[0]).toBe('__EntityTitle__ 23');
    const next = screen.getByRole('button', { name: 'Next' });
    await user.click(next);
    await waitFor(() => expect(rowNames()[0]).toBe('__EntityTitle__ 13'));
    await user.click(next);
    await waitFor(() => expect(rowNames()).toHaveLength(3));
    expect(next).toHaveAttribute('aria-disabled', 'true');
  });

  it('tells "nothing matches" from "nothing there"', async () => {
    const user = open({ q: 'zzz' });
    expect(
      await screen.findByRole('heading', { name: 'No __feature_title__ match' }),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Clear search and filters' }),
    );
    expect(await screen.findByText('23 in total')).toBeInTheDocument();
  });

  it('says so when there are no records at all', async () => {
    server.use(
      http.get(url, () => HttpResponse.json({ items: [], total: 0 })),
    );
    open();
    expect(
      await screen.findByRole('heading', { name: 'No __feature_title__ yet' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).toBeNull();
  });

  it('recovers from a failed load with "Try again"', async () => {
    injectFault('__feature__.list');
    const user = open();
    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('23 in total')).toBeInTheDocument();
  });
  // gen:write-start

  it('explains rejected input and keeps what was typed', async () => {
    const user = open();
    await screen.findByText('23 in total');
    await user.click(screen.getByRole('button', { name: 'New __entity_title__' }));
    const dialog = within(
      await screen.findByRole('dialog', { name: 'New __entity_title__' }),
    );
    const name = dialog.getByRole('textbox', { name: 'Name' });

    await user.click(dialog.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(name).toHaveAccessibleDescription('This field is required.'),
    );
    expect(name).toHaveFocus();

    await user.type(name, '__EntityTitle__ 01');
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(name).toHaveAccessibleDescription('This is already in use.'),
    );

    injectFault('__feature__.save');
    await user.type(name, ' again');
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'Something went wrong on our side',
    );
    expect(name).toHaveValue('__EntityTitle__ 01 again');
  });

  it('never repeats a saved record when the list cannot refresh', async () => {
    const posts: unknown[] = [];
    let isListDown = false;
    server.use(
      http.post(url, async ({ request }) => {
        const input = (await request.clone().json()) as { name: string };
        posts.push(input);
        return HttpResponse.json(
          __entity__Db.create({ name: input.name, status: 'active' }),
          { status: 201 },
        );
      }),
      http.get(url, () =>
        isListDown
          ? HttpResponse.json({ title: 'Down', status: 503 }, { status: 503 })
          : HttpResponse.json(__entity__Db.page({})),
      ),
    );
    const user = open();
    await screen.findByText('23 in total');
    isListDown = true;
    await user.click(screen.getByRole('button', { name: 'New __entity_title__' }));
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Fresh');
    await user.dblClick(screen.getByRole('button', { name: 'Save' }));

    // Saved is saved: the dialog closes, the old rows stay, marked as old.
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(
      await screen.findByText('This may be out of date'),
    ).toBeInTheDocument();
    expect(rowNames()[0]).toBe('__EntityTitle__ 23');

    isListDown = false;
    await user.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(rowNames()[0]).toBe('Fresh'));
    expect(rowNames().filter((name) => name === 'Fresh')).toHaveLength(1);
    expect(screen.queryByText('This may be out of date')).toBeNull();
    expect(posts).toHaveLength(1);
  });
  // gen:write-end
  // gen:delete-start

  it('moves to the page before when the last record of a page is deleted', async () => {
    // 21 active or archived records make the third page hold one.
    __entity__Db.remove('__feature_path__-01');
    __entity__Db.remove('__feature_path__-02');
    const user = open({ page: 3 });
    await waitFor(() => expect(rowNames()).toEqual(['__EntityTitle__ 03']));
    await user.click(
      screen.getByRole('button', { name: 'Delete __EntityTitle__ 03' }),
    );
    const dialog = within(await screen.findByRole('alertdialog'));
    await user.click(dialog.getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(rowNames()).toHaveLength(10));
    expect(rowNames().at(-1)).toBe('__EntityTitle__ 04');
    expect(screen.queryByRole('heading', { name: /match/ })).toBeNull();
    // The button that opened the dialog is gone with its row.
    expect(
      screen.getByRole('button', { name: 'New __entity_title__' }),
    ).toHaveFocus();
  });
  // gen:delete-end
});
