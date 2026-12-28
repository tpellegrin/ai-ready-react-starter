import { Flex } from 'components/Flex';
import { Field } from 'components/Form/Field';
import { Select } from 'components/Form/Select';
import { Grid } from 'components/Grid';
import { Pagination } from 'components/Pagination';
import { SearchField } from 'components/SearchField';
import {
  choiceParam,
  pageParam,
  sortParam,
  textParam,
  useSearchCriteria,
} from 'globals/navigation/searchCriteria';

const STATUSES = ['all', 'active', 'archived'] as const;

/** What the address holds: #/items?q=ink&status=active&sort=-name&page=2 */
const itemSearch = {
  q: textParam(),
  status: choiceParam(STATUSES, 'all'),
  sort: sortParam(['name', 'updatedAt'], { key: 'name', direction: 'asc' }),
  page: pageParam(),
};

type Props = {
  /** Localized: t('items.list.search'), … */
  labels: { search: string; status: string } & Record<
    (typeof STATUSES)[number],
    string
  >;
  pageCount: number;
};

/** `criteria` is also what the list's query takes, and its cache key. */
export const ItemSearch = ({ labels, pageCount }: Props) => {
  const { criteria, setCriteria } = useSearchCriteria(itemSearch);
  return (
    <Flex>
      <Grid gap="md" minColumnWidth="14rem">
        <SearchField
          label={labels.search}
          value={criteria.q}
          onSearch={(q) => setCriteria({ q }, { replace: true })}
        />
        <Field label={labels.status}>
          {(control) => (
            <Select
              {...control}
              controlSize="small"
              value={criteria.status}
              options={STATUSES.map((value) => ({
                value,
                label: labels[value],
              }))}
              onChange={(event) =>
                setCriteria({
                  status: itemSearch.status.read(event.target.value),
                })
              }
            />
          )}
        </Field>
      </Grid>
      <Pagination
        page={criteria.page}
        pageCount={pageCount}
        onPageChange={(page) => setCriteria({ page })}
      />
    </Flex>
  );
};
