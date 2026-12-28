/** @vitest-environment jsdom */
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderWithProviders } from 'test/utils';

import { DataTable, type DataTableColumn, type DataTableSort } from './index';

type Item = { id: string; name: string; quantity: number };
type Key = 'name' | 'quantity';

const columns: DataTableColumn<Item, Key>[] = [
  {
    id: 'name',
    header: 'Name',
    isRowHeader: true,
    sortKey: 'name',
    cell: (item) => item.name,
  },
  {
    id: 'quantity',
    header: 'Quantity',
    sortKey: 'quantity',
    // Largest first is what people look for.
    firstDirection: 'desc',
    cell: (item) => item.quantity,
  },
];
const rows: Item[] = [
  { id: '1', name: 'Alpha', quantity: 12 },
  { id: '2', name: 'Beta', quantity: 3 },
];

const show = (props: {
  sort?: DataTableSort<Key>;
  onSortChange?: (sort: DataTableSort<Key>) => void;
}) =>
  renderWithProviders(
    <DataTable
      label="Items"
      columns={columns}
      rows={rows}
      getRowKey={(item) => item.id}
      {...props}
    />,
  );

/**
 * jsdom knows no container sizes and applies the narrow layout, which hides
 * the header row. What each layout looks like is tested in the stories.
 */
const hidden = true;

describe('DataTable', () => {
  it('asks for the other direction, or for the first one of a new column', async () => {
    const onSortChange = vi.fn();
    show({ sort: { key: 'name', direction: 'asc' }, onSortChange });
    expect(
      screen.getByRole('columnheader', { name: 'Name', hidden }),
    ).toHaveAttribute('aria-sort', 'ascending');
    fireEvent.click(screen.getByRole('button', { name: 'Name', hidden }));
    expect(onSortChange).toHaveBeenLastCalledWith({
      key: 'name',
      direction: 'desc',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Quantity', hidden }));
    expect(onSortChange).toHaveBeenLastCalledWith({
      key: 'quantity',
      direction: 'desc',
    });
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: 'Sort by' }),
      'Quantity, ascending',
    );
    expect(onSortChange).toHaveBeenLastCalledWith({
      key: 'quantity',
      direction: 'asc',
    });
  });

  it('is a plain table when there is nothing to sort', () => {
    show({});
    const table = screen.getByRole('table', { name: 'Items' });
    expect(within(table).queryByRole('button', { hidden })).toBeNull();
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(
      within(table)
        .getAllByRole('rowheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Alpha', 'Beta']);
  });
});
