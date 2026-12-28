import type { ReactNode } from 'react';

export type SortDirection = 'asc' | 'desc';
export type DataTableSort<TSortKey extends string> = {
  key: TSortKey;
  direction: SortDirection;
};

export type DataTableColumn<TRow, TSortKey extends string = string> = {
  id: string;
  /** Column heading; also the label of the value on narrow screens. */
  header: string;
  /** Read out but not shown, e.g. for the column of row actions. */
  isHeaderHidden?: boolean | undefined;
  cell: (row: TRow) => ReactNode;
  /** The value that names the row (one column). Put the row's link here. */
  isRowHeader?: boolean | undefined;
  /** The first to go where room is short: a narrow table, and a phone. */
  isHiddenWhenNarrow?: boolean | undefined;
  /** Short values that read badly over two lines: codes, dates. */
  isOneLine?: boolean | undefined;
  /** `end` for amounts and other numbers: digits line up, on one line. */
  align?: 'start' | 'end' | undefined;
  /** Makes the column sortable, under the name the caller sorts by. */
  sortKey?: TSortKey | undefined;
  /** Direction of the first click (default `asc`; dates often start `desc`). */
  firstDirection?: SortDirection | undefined;
};

export type Props<TRow, TSortKey extends string> = {
  /** Accessible name of the table. */
  label: string;
  columns: readonly DataTableColumn<TRow, TSortKey>[];
  rows: readonly TRow[];
  getRowKey: (row: TRow) => string;
  /** Current order. Sorting itself is the caller's job (usually the server). */
  sort?: DataTableSort<TSortKey> | undefined;
  onSortChange?: ((sort: DataTableSort<TSortKey>) => void) | undefined;
  /** The rows are about to be replaced: dims them and sets aria-busy. */
  isBusy?: boolean | undefined;
};
