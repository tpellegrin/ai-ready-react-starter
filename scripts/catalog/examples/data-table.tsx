import { DataTable, type DataTableColumn } from 'components/DataTable';
import { LinkBase } from 'components/LinkBase';
import type { SortOrder } from 'globals/navigation/searchCriteria';
import { formatNumber } from 'i18n';
import { useI18n } from 'i18n/provider';

type Item = { id: string; name: string; quantity: number };
type SortKey = 'name' | 'quantity';

type Props = {
  /** Localized: t('items.list.title'), t('items.fields.name'), … */
  labels: { title: string; name: string; quantity: string };
  /** One page, in the order the server put it. */
  items: readonly Item[];
  sort: SortOrder<SortKey>;
  onSortChange: (sort: SortOrder<SortKey>) => void;
  isUpdating: boolean;
};

/** Rows become labelled blocks where the columns do not fit (phones). */
export const ItemTable = ({
  labels,
  items,
  sort,
  onSortChange,
  isUpdating,
}: Props) => {
  const { lang } = useI18n();
  const columns: DataTableColumn<Item, SortKey>[] = [
    {
      id: 'name',
      header: labels.name,
      isRowHeader: true,
      sortKey: 'name',
      cell: ({ id, name }) => (
        <LinkBase to={`/items/${encodeURIComponent(id)}`}>{name}</LinkBase>
      ),
    },
    {
      id: 'quantity',
      header: labels.quantity,
      align: 'end',
      sortKey: 'quantity',
      cell: ({ quantity }) => formatNumber(quantity, { locale: lang }),
    },
  ];
  return (
    <DataTable
      label={labels.title}
      columns={columns}
      rows={items}
      getRowKey={({ id }) => id}
      sort={sort}
      onSortChange={onSortChange}
      isBusy={isUpdating}
    />
  );
};
