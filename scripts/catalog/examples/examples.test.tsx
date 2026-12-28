/** @vitest-environment jsdom */
/**
 * What `pnpm catalog --task` prints gets copied. So each example is used here
 * once, the way its comments say; one without a check fails.
 */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import type { ReactElement } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { z } from 'zod';

import { apiClient } from 'api/client';
import { useConfirmedWrite } from 'api/writes';
import { server } from 'mocks/node';
// starter:session-start
import { createFakeAuthAdapter, testUser } from 'test/auth';
// starter:session-end
import { renderWithProviders } from 'test/utils';

import { itemListQuery, useRenameItem } from './call-api';
import { DeleteItem } from './confirm-delete';
import { PriceField } from './currency-field';
import { ItemTable } from './data-table';
import { DayField } from './date-field';
import { EditItem } from './edit-in-dialog';
import { Feedback } from './feedback';
import { ItemForm, type ItemInput } from './form';
import { FormattedValues } from './format-values';
import { Actions } from './link-button';
import { ItemList } from './load-states';
import { Entrance } from './motion';
import { movedRoutes } from './moved-address';
import { ItemPage } from './page-layout';
import { Opening } from './page-section';
import { Overview } from './part-that-may-crash';
import { ItemPicker } from './pick-from-many';
import { ItemSearch } from './shareable-search';
import { Answers } from './show-hide';
// starter:session-start
import { Account } from './signed-in-user';
// starter:session-end
import { Header } from './site-navigation';

const user = userEvent.setup();
const show = (ui: ReactElement, route = '/') =>
  renderWithProviders(ui, { route });
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const link = (name: string) => screen.getByRole('link', { name });

const items = [{ id: '1', name: 'Ink' }];
const fields = { name: 'Name', email: 'Email' };
const useCreateItem = () =>
  useConfirmedWrite({
    mutationFn: (body: ItemInput) =>
      apiClient.request({
        method: 'POST',
        path: '/items',
        body,
        schema: z.object({ id: z.string() }),
      }),
    refresh: [],
  });

const CHECKS: Record<string, () => Promise<void> | void> = {
  'call-api': async () => {
    let isDown = false;
    server.use(
      http.get('*/items', () =>
        isDown
          ? new HttpResponse(null, { status: 500 })
          : HttpResponse.json(items),
      ),
      http.patch('*/items/1', () => {
        isDown = true;
        return HttpResponse.json({ id: '1', name: 'Paper' });
      }),
    );
    const Rename = () => {
      const { mutate } = useRenameItem();
      return (
        <button onClick={() => mutate({ id: '1', name: 'Paper' })}>
          Rename
        </button>
      );
    };
    show(
      <>
        <ItemList labels={{ error: 'No items', empty: 'Nothing yet' }} />
        <Rename />
      </>,
    );
    await screen.findByText('Ink');
    await user.click(button('Rename'));
    // Confirmed: it shows, although reading the list again fails.
    expect(await screen.findByText('Paper')).toBeInTheDocument();
    expect(itemListQuery().queryKey).toEqual(['items', 'list']);
  },

  'confirm-delete': async () => {
    const deleteItem = vi.fn(() => Promise.resolve());
    show(
      <DeleteItem
        id="7"
        labels={{
          action: 'Delete',
          title: 'Delete Ink?',
          whatIsLost: 'Its history goes, too.',
          done: 'Ink is deleted',
        }}
        deleteItem={deleteItem}
        focusAfter={() => null}
      />,
    );
    await user.click(button('Delete'));
    const dialog = screen.getByRole('alertdialog', { name: 'Delete Ink?' });
    expect(deleteItem).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Ink is deleted')).toBeInTheDocument();
    expect(deleteItem).toHaveBeenCalledOnce();
  },

  'currency-field': async () => {
    const onAmount = vi.fn();
    show(<PriceField label="Price" onAmount={onAmount} />);
    await user.type(screen.getByRole('textbox', { name: /Price/ }), '1234.5');
    expect(onAmount).toHaveBeenLastCalledWith(123_450);
  },

  'data-table': async () => {
    const onSortChange = vi.fn();
    show(
      <ItemTable
        labels={{ title: 'Items', name: 'Name', quantity: 'Quantity' }}
        items={[{ id: 'a/b', name: 'Ink', quantity: 1200 }]}
        sort={{ key: 'name', direction: 'asc' }}
        onSortChange={onSortChange}
        isUpdating={false}
      />,
    );
    expect(link('Ink')).toHaveAttribute('href', '/items/a%2Fb');
    expect(screen.getByText('1,200')).toBeInTheDocument();
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Sort by' }),
      'Quantity, descending',
    );
    expect(onSortChange).toHaveBeenCalledWith({
      key: 'quantity',
      direction: 'desc',
    });
  },

  'date-field': async () => {
    const onDay = vi.fn();
    show(<DayField label="Day" onDay={onDay} />);
    const field = screen.getByLabelText(/Day/);
    await user.clear(field);
    await user.type(field, '2026-05-04');
    expect(onDay).toHaveBeenLastCalledWith('2026-05-04');
  },

  'edit-in-dialog': async () => {
    let answer: (saved: { id: string }) => void = () => undefined;
    const save = vi.fn(
      (_item: ItemInput) =>
        new Promise<{ id: string }>((resolve) => {
          answer = resolve;
        }),
    );
    show(
      <EditItem
        item={{ name: 'Ink', email: 'ink@example.com' }}
        labels={{ action: 'Edit', title: 'Edit Ink', fields }}
        save={save}
      />,
    );
    await user.click(button('Edit'));
    const dialog = screen.getByRole('dialog', { name: 'Edit Ink' });
    await user.type(within(dialog).getByRole('textbox', { name: /Name/ }), 's');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith({
        name: 'Inks',
        email: 'ink@example.com',
      }),
    );
    await user.keyboard('{Escape}');
    expect(dialog).toBeInTheDocument();
    answer({ id: '1' });
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(button('Edit')).toHaveFocus();
  },

  feedback: async () => {
    show(<Feedback saved="Saved" problem="No connection" />);
    expect(screen.getByRole('alert')).toHaveTextContent('No connection');
    await user.click(button('Save'));
    expect(await screen.findByText('Saved')).toBeInTheDocument();
  },

  form: async () => {
    const onSaved = vi.fn();
    let isTaken = true;
    server.use(
      http.post('*/items', () =>
        isTaken
          ? HttpResponse.json({ errors: { email: ['taken'] } }, { status: 422 })
          : HttpResponse.json({ id: '7' }, { status: 201 }),
      ),
    );
    const NewItem = () => (
      <ItemForm
        initial={{ name: '', email: '' }}
        labels={fields}
        save={useCreateItem().mutateAsync}
        onSaved={onSaved}
        onCancel={vi.fn()}
      />
    );
    show(<NewItem />);
    const name = screen.getByRole('textbox', { name: /Name/ });
    const email = screen.getByRole('textbox', { name: /Email/ });
    await user.click(button('Save'));
    await waitFor(() => expect(name).toHaveFocus());
    expect(name).toBeInvalid();

    await user.type(name, 'Ink');
    await user.type(email, 'ink@example.com');
    await user.click(button('Save'));
    await waitFor(() => expect(email).toBeInvalid());
    expect(email).toHaveFocus();
    expect(name).toHaveValue('Ink');

    isTaken = false;
    await user.click(button('Save'));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith({ id: '7' }));
  },

  'format-values': () => {
    show(<FormattedValues />);
    expect(
      screen.getAllByRole('listitem').map((item) => item.textContent),
    ).toEqual(['May 1, 2026', 'R$1,234.50', '12,000', '8%', '2.4 kB']);
  },

  'link-button': () => {
    show(<Actions labels={{ start: 'Start', docs: 'Docs' }} />);
    expect(link('Start')).toHaveAttribute('href', '/about');
    expect(link('Docs')).toHaveAttribute('href', 'https://example.com/docs');
  },

  'load-states': async () => {
    let status = 500;
    server.use(
      http.get('*/items', () =>
        status === 200
          ? HttpResponse.json([])
          : new HttpResponse(null, { status }),
      ),
    );
    show(<ItemList labels={{ error: 'No items', empty: 'Nothing yet' }} />);
    expect(await screen.findByText('No items')).toBeInTheDocument();
    status = 200;
    await user.click(button('Try again'));
    expect(await screen.findByText('Nothing yet')).toBeInTheDocument();
  },

  motion: () => {
    show(<Entrance>Hello</Entrance>);
    expect(screen.getByText('Hello')).toBeInTheDocument();
  },

  'moved-address': async () => {
    const router = createMemoryRouter(
      [
        ...movedRoutes.map(({ path, element }) => ({
          path: String(path),
          element,
        })),
        { path: '/items/:id', element: <p>one item</p> },
      ],
      { initialEntries: ['/things/a%2Fb'] },
    );
    render(<RouterProvider router={router} />);
    expect(await screen.findByText('one item')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/items/a%2Fb');
  },

  'page-layout': async () => {
    const onAction = vi.fn();
    const labels = {
      title: 'Ink',
      back: 'Items',
      state: 'Active',
      action: 'Edit',
    };
    show(
      <ItemPage labels={labels} backTo="/items" onAction={onAction}>
        <p>Content</p>
      </ItemPage>,
    );
    const main = within(screen.getByRole('main'));
    expect(main.getByRole('heading', { level: 1 })).toHaveTextContent('Ink');
    expect(link('Items')).toHaveAttribute('href', '/items');
    await user.click(button('Edit'));
    expect(onAction).toHaveBeenCalledOnce();
  },

  'page-section': () => {
    const labels = {
      title: 'Hello',
      intro: 'Welcome',
      action: 'Start',
      facts: 'Facts',
    };
    show(<Opening labels={labels} actionTo="/about" />);
    expect(screen.getByRole('region', { name: 'Hello' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Facts' })).toBeInTheDocument();
  },

  'part-that-may-crash': async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const crash = new Error('no data');
    const data = { isThere: false };
    const Chart = () => {
      if (!data.isThere) throw crash;
      return <p>Chart</p>;
    };
    show(
      <Overview title="Sales" chart={<Chart />}>
        <p>1,204 items</p>
      </Overview>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
    expect(screen.getByText('1,204 items')).toBeInTheDocument();
    expect(log).toHaveBeenCalledWith('[unexpected]', crash);
    log.mockRestore();

    data.isThere = true;
    await user.click(button('Try again'));
    expect(screen.getByText('Chart')).toBeInTheDocument();
  },
  'pick-from-many': async () => {
    server.use(
      http.get('*/items', ({ request }) => {
        const isAsked = new URL(request.url).searchParams.get('q') === 'in';
        return HttpResponse.json({ items: isAsked ? items : [], total: 40 });
      }),
    );
    const onChange = vi.fn();
    show(<ItemPicker label="Item" value={null} onChange={onChange} />);
    await user.type(screen.getByRole('combobox', { name: /Item/ }), 'in');
    await user.click(await screen.findByRole('option', { name: 'Ink' }));
    expect(onChange).toHaveBeenCalledWith(items[0]);
  },

  'shareable-search': async () => {
    const labels = {
      search: 'Search',
      status: 'Status',
      all: 'All',
      active: 'Active',
      archived: 'Archived',
    };
    const router = createMemoryRouter(
      [{ path: '/', element: <ItemSearch labels={labels} pageCount={3} /> }],
      { initialEntries: ['/?q=ink&status=active&page=2'] },
    );
    renderWithProviders(<RouterProvider router={router} />);
    expect(screen.getByRole('searchbox', { name: 'Search' })).toHaveValue(
      'ink',
    );
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Status' }),
      'Archived',
    );
    await waitFor(() =>
      expect(router.state.location.search).toBe('?q=ink&status=archived'),
    );
  },

  'show-hide': async () => {
    show(
      <Answers answers={[{ id: '1', question: 'Why?', answer: 'Because.' }]} />,
    );
    expect(screen.getByText('Because.')).not.toBeVisible();
    await user.click(screen.getByText('Why?'));
    expect(screen.getByText('Because.')).toBeVisible();
  },

  // starter:session-start
  'signed-in-user': async () => {
    const authAdapter = createFakeAuthAdapter({ user: testUser });
    renderWithProviders(<Account signOutLabel="Sign out" />, {
      route: '/',
      authAdapter,
    });
    expect(await screen.findByText('Ada')).toBeInTheDocument();
    await user.click(button('Sign out'));
    await waitFor(() => expect(screen.queryByText('Ada')).toBeNull());
  },
  // starter:session-end

  'site-navigation': () => {
    const labels = { nav: 'Main', home: 'Home', about: 'About' };
    show(<Header labels={labels} />, '/about');
    expect(screen.getByRole('navigation', { name: 'Main' })).toContainElement(
      link('About'),
    );
    expect(link('About')).toHaveAttribute('aria-current', 'page');
  },
};

const examples = Object.keys(
  import.meta.glob(['./*.{ts,tsx}', '!./*.test.tsx']),
).map((file) => file.replace(/^\.\/|\.tsx?$/g, ''));

describe('the examples of the catalog', () => {
  it.each(examples)('%s does what it says', async (name) => {
    const check = CHECKS[name];
    if (!check) throw new Error(`Add a check for ${name} to CHECKS.`);
    await check();
  });
});
