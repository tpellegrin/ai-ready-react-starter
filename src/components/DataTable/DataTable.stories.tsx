import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, within } from 'storybook/test';

import { Button } from 'components/Button';
import { LinkBase } from 'components/LinkBase';
import { StatusLabel } from 'components/StatusLabel';

import {
  DataTable,
  type DataTableColumn,
  type DataTableSort,
  type SortDirection,
} from './index';

type Item = {
  id: string;
  name: string;
  owner: string;
  quantity: number;
  isActive: boolean;
};
type SortKey = 'name' | 'quantity';

const ITEMS: readonly Item[] = [
  { id: '1', name: 'Alpha', owner: 'Ada', quantity: 1200, isActive: true },
  { id: '2', name: 'Beta', owner: 'Grace', quantity: 35, isActive: false },
  { id: '3', name: 'Gamma', owner: 'Lin', quantity: 8, isActive: true },
];
const LONG: readonly Item[] = [
  {
    id: '4',
    name: 'An item whose name is far longer than anybody planned for, with a reference like REF-2026-000000000000000000042',
    owner: 'Wolfeschlegelsteinhausenbergerdorff',
    quantity: 1234567890,
    isActive: true,
  },
  ...ITEMS,
];

const columns: readonly DataTableColumn<Item, SortKey>[] = [
  {
    id: 'name',
    header: 'Name',
    isRowHeader: true,
    sortKey: 'name',
    cell: (item) => <LinkBase to={`/items/${item.id}`}>{item.name}</LinkBase>,
  },
  { id: 'owner', header: 'Owner', cell: (item) => item.owner },
  {
    id: 'reference',
    header: 'Reference',
    isHiddenWhenNarrow: true,
    cell: (item) => `REF-${item.id}`,
  },
  {
    id: 'state',
    header: 'State',
    cell: (item) => (
      <StatusLabel tone={item.isActive ? 'success' : 'neutral'}>
        {item.isActive ? 'Active' : 'Archived'}
      </StatusLabel>
    ),
  },
  {
    id: 'quantity',
    header: 'Quantity',
    align: 'end',
    sortKey: 'quantity',
    firstDirection: 'desc',
    cell: (item) => item.quantity.toLocaleString('en-US'),
  },
  {
    id: 'actions',
    header: 'Actions',
    isHeaderHidden: true,
    align: 'end',
    cell: (item) => (
      <Button
        isCompact
        size="smallTight"
        variant="tertiary"
        label="Edit"
        aria-label={`Edit ${item.name}`}
      />
    ),
  },
];

const factor: Record<SortDirection, number> = { asc: 1, desc: -1 };

/** The caller owns the order; here it sorts in memory, usually a server does. */
const SortableTable = ({
  items = ITEMS,
  isBusy,
  onSort,
  width = '60rem',
  extraColumns = [],
}: {
  items?: readonly Item[] | undefined;
  extraColumns?: readonly DataTableColumn<Item, SortKey>[] | undefined;
  isBusy?: boolean | undefined;
  onSort?: ((sort: DataTableSort<SortKey>) => void) | undefined;
  width?: string | undefined;
}) => {
  const [sort, setSort] = useState<DataTableSort<SortKey>>({
    key: 'name',
    direction: 'asc',
  });
  const rows = [...items].sort(
    (a, b) =>
      factor[sort.direction] *
      (sort.key === 'name'
        ? a.name.localeCompare(b.name)
        : a.quantity - b.quantity),
  );
  return (
    <div style={{ width: '100%', maxWidth: width }}>
      <DataTable
        label="Items"
        columns={[...columns, ...extraColumns]}
        rows={rows}
        getRowKey={(item) => item.id}
        sort={sort}
        onSortChange={(next) => {
          setSort(next);
          onSort?.(next);
        }}
        isBusy={isBusy}
      />
    </div>
  );
};

const meta = {
  title: 'Components/DataTable',
  component: SortableTable,
  args: { onSort: fn() },
} satisfies Meta<typeof SortableTable>;

export default meta;
type Story = StoryObj<typeof meta>;

const names = (canvasElement: HTMLElement) =>
  within(canvasElement)
    .getAllByRole('rowheader')
    .map((cell) => cell.textContent);

export const Wide: Story = {
  globals: { viewport: { value: 'desktop' } },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const table = canvas.getByRole('table', { name: 'Items' });
    await expect(within(table).getAllByRole('row')).toHaveLength(4);
    await expect(names(canvasElement)).toEqual(['Alpha', 'Beta', 'Gamma']);

    const sortByName = canvas.queryByRole('button', { name: 'Name' });
    // Narrow test browsers show the stacked layout (see Stacked).
    if (!sortByName) return;
    await userEvent.click(sortByName);
    await expect(names(canvasElement)).toEqual(['Gamma', 'Beta', 'Alpha']);
    await expect(
      canvas.getByRole('columnheader', { name: 'Name' }),
    ).toHaveAttribute('aria-sort', 'descending');

    // A column can start with its largest values.
    await userEvent.click(canvas.getByRole('button', { name: 'Quantity' }));
    await expect(args.onSort).toHaveBeenLastCalledWith({
      key: 'quantity',
      direction: 'desc',
    });
  },
};

/** In a narrow container rows stack, with labels, and sorting is a select. */
export const Stacked: Story = {
  args: { width: '20rem' },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await expect(canvas.queryByRole('columnheader')).toBeNull();
    // Still a table to assistive technology, although nothing looks like one.
    const [, beta] = canvas.getAllByRole('row');
    await expect(beta).toHaveTextContent('OwnerGrace');
    // What a column says it can spare on a phone stays away.
    await expect(
      within(beta as HTMLElement).getByText('REF-2'),
    ).not.toBeVisible();
    await userEvent.selectOptions(
      canvas.getByRole('combobox', { name: 'Sort by' }),
      'Quantity, ascending',
    );
    await expect(names(canvasElement)).toEqual(['Gamma', 'Beta', 'Alpha']);
  },
};

/**
 * Seven columns do not fit where five do: the ones that can be spared go
 * first, and only then do rows stack. Numbers never break.
 */
export const ManyColumns: Story = {
  args: {
    width: '52rem',
    extraColumns: [
      {
        id: 'price',
        header: 'Price',
        align: 'end',
        cell: (item) => `€${item.quantity.toLocaleString('en-US')}.00`,
      },
      {
        id: 'site',
        header: 'Site',
        isOneLine: true,
        cell: () => 'North warehouse 2',
      },
    ],
  },
  play: async ({ canvas, canvasElement }) => {
    const room = canvasElement.querySelector('[role=table]')?.clientWidth ?? 0;
    // Test browsers narrower than this show the stacked layout.
    if (room < 52 * 16) return;
    await expect(
      canvas.getByRole('columnheader', { name: 'Price' }),
    ).toBeVisible();
    await expect(
      canvas.queryByRole('columnheader', { name: 'Reference' }),
    ).toBeNull();
    const price = canvas.getByRole('cell', { name: '€1,200.00' });
    const lines = document.createRange();
    lines.selectNodeContents(price);
    await expect(lines.getClientRects()).toHaveLength(1);
  },
};

/** Long values wrap; the table never forces the page to scroll sideways. */
export const LongContent: Story = {
  args: { items: LONG, width: '20rem' },
  play: async ({ canvas }) => {
    const table = canvas.getByRole('table');
    await expect(table.scrollWidth).toBeLessThanOrEqual(
      table.parentElement?.clientWidth ?? 0,
    );
  },
};

/** While other rows load, the current ones stay readable. */
export const Busy: Story = {
  args: { isBusy: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('table')).toHaveAttribute(
      'aria-busy',
      'true',
    );
  },
};

/** Room for the text of a select, and what its longest option needs. */
const textRoom = (select: HTMLSelectElement) => {
  const { fontWeight, fontSize, fontFamily, paddingLeft, paddingRight } =
    getComputedStyle(select);
  const text = document.createElement('canvas').getContext('2d');
  if (!text) throw new Error('This browser cannot measure text');
  text.font = `${fontWeight} ${fontSize} ${fontFamily}`;
  return {
    given:
      select.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight),
    needed: Math.max(
      ...[...select.options].map(({ text: name }) =>
        Math.floor(text.measureText(name).width),
      ),
    ),
  };
};

/** The select moves below its label before it cuts off what it says. */
export const LongSortNames: Story = {
  render: () => (
    <div style={{ width: '22.5rem' }}>
      <DataTable
        label="Items"
        columns={[
          {
            id: 'changed',
            header: 'Date of the last change',
            isRowHeader: true,
            sortKey: 'changed',
            cell: (item: Item) => item.name,
          },
        ]}
        rows={ITEMS}
        getRowKey={(item) => item.id}
        sort={{ key: 'changed', direction: 'desc' }}
        onSortChange={fn()}
      />
    </div>
  ),
  play: async ({ canvas }) => {
    await document.fonts.ready;
    const { given, needed } = textRoom(canvas.getByRole('combobox'));
    await expect(given).toBeGreaterThanOrEqual(needed);
  },
};

export const PseudoLocale: Story = {
  args: { width: '20rem' },
  globals: { locale: 'pseudo' },
};
