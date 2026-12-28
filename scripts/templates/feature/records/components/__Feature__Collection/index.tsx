// gen:write-start
import { useRef, useState } from 'react';

// gen:write-end
import { Button } from 'components/Button';
import { DataTable, type DataTableColumn } from 'components/DataTable';
import { EmptyState } from 'components/EmptyState';
import { ErrorState } from 'components/ErrorState';
import { Field } from 'components/Form/Field';
import { Select } from 'components/Form/Select';
import { LinkBase } from 'components/LinkBase';
import { LoadingState } from 'components/LoadingState';
import { OutdatedNotice } from 'components/OutdatedNotice';
import { Pagination } from 'components/Pagination';
import { SearchField } from 'components/SearchField';
import { StatusLabel } from 'components/StatusLabel';
import { formatDate, formatNumber } from 'i18n';
import { useI18n } from 'i18n/provider';

import {
  __ENTITY___STATUS_FILTERS,
  type __Entity__,
  type __Entity__Criteria,
  type __Entity__SortKey,
} from '../../model';
// gen:write-start
import { __Entity__Dialogs, type __Entity__Action } from '../__Entity__Dialogs';
// gen:write-end

import { use__Feature__Collection } from './logic';
import {
  // gen:write-start
  ___Feature__CollectionActions,
  // gen:write-end
  ___Feature__CollectionFilter,
  ___Feature__CollectionRoot,
  ___Feature__CollectionSearch,
  ___Feature__CollectionSummary,
  ___Feature__CollectionToolbar,
} from './styles';

type Props = {
  /** What the list shows (owned by the page, in its address). */
  criteria: __Entity__Criteria;
  /** `replace`: do not add a history entry (used while typing). */
  onCriteriaChange: (
    patch: Partial<__Entity__Criteria>,
    options?: { replace?: boolean | undefined },
  ) => void;
  /** Address of a record's page; without it, names are plain text. */
  recordHref?: ((id: string) => string) | undefined;
};

/** __FeatureTitle__: search, filter, sort and page through the records. */
export const __Feature__Collection = ({
  criteria,
  onCriteriaChange,
  recordHref,
}: Props) => {
  const { t, lang } = useI18n();
  const list = use__Feature__Collection(criteria, onCriteriaChange);
  // gen:write-start
  const [action, setAction] = useState<__Entity__Action | null>(null);
  // Focus goes here when the button that opened a dialog is gone.
  const createRef = useRef<HTMLButtonElement>(null);
  const createButton = (
    <Button
      ref={createRef}
      isCompact
      size="small"
      label={t('__feature__.actions.create')}
      onClick={() => setAction({ type: 'create' })}
    />
  );
  // gen:write-end

  const columns: DataTableColumn<__Entity__, __Entity__SortKey>[] = [
    {
      id: 'name',
      header: t('__feature__.fields.name'),
      isRowHeader: true,
      sortKey: 'name',
      cell: (record) =>
        recordHref ? (
          <LinkBase to={recordHref(record.id)}>{record.name}</LinkBase>
        ) : (
          record.name
        ),
    },
    {
      id: 'status',
      header: t('__feature__.fields.status'),
      cell: ({ status }) => (
        <StatusLabel tone={status === 'active' ? 'success' : 'neutral'}>
          {t(`__feature__.status.${status}`)}
        </StatusLabel>
      ),
    },
    {
      id: 'updatedAt',
      header: t('__feature__.fields.updatedAt'),
      isOneLine: true,
      sortKey: 'updatedAt',
      firstDirection: 'desc',
      cell: ({ updatedAt }) => formatDate(updatedAt, { locale: lang }),
    },
    // gen:write-start
    {
      id: 'actions',
      header: t('__feature__.fields.actions'),
      isHeaderHidden: true,
      align: 'end',
      cell: (record) => (
        <___Feature__CollectionActions>
          <Button
            isCompact
            size="smallTight"
            variant="quiet"
            label={t('__feature__.actions.edit')}
            aria-label={t('__feature__.actions.editNamed', {
              name: record.name,
            })}
            onClick={() => setAction({ type: 'edit', record })}
          />
          {/* gen:delete-start */}
          <Button
            isCompact
            size="smallTight"
            variant="quiet"
            label={t('__feature__.actions.delete')}
            aria-label={t('__feature__.actions.deleteNamed', {
              name: record.name,
            })}
            onClick={() => setAction({ type: 'delete', record })}
          />
          {/* gen:delete-end */}
        </___Feature__CollectionActions>
      ),
    },
    // gen:write-end
  ];

  return (
    <___Feature__CollectionRoot aria-label={t('__feature__.title')}>
      {list.status === 'empty' ? null : (
        <___Feature__CollectionToolbar>
            <___Feature__CollectionSearch>
              <SearchField
                label={t('__feature__.filters.search')}
                value={criteria.q}
                onSearch={(q) => onCriteriaChange({ q }, { replace: true })}
              />
            </___Feature__CollectionSearch>
            <___Feature__CollectionFilter>
              <Field label={t('__feature__.fields.status')}>
                {(control) => (
                  <Select
                    {...control}
                    controlSize="small"
                    value={criteria.status}
                    onChange={(event) => {
                      const status = __ENTITY___STATUS_FILTERS.find(
                        (option) => option === event.target.value,
                      );
                      if (status) onCriteriaChange({ status });
                    }}
                    options={__ENTITY___STATUS_FILTERS.map((status) => ({
                      value: status,
                      label: t(`__feature__.status.${status}`),
                    }))}
                  />
                )}
              </Field>
            </___Feature__CollectionFilter>
          {/* gen:write-start */}
          {createButton}
          {/* gen:write-end */}
        </___Feature__CollectionToolbar>
      )}

      {/* Always there, so a new result count is announced. */}
      <___Feature__CollectionSummary role="status">
        {list.total === null || list.status === 'empty'
          ? null
          : t('__feature__.list.total', {
              count: formatNumber(list.total, { locale: lang }),
            })}
      </___Feature__CollectionSummary>

      {list.refreshErrorKey ? (
        <OutdatedNotice
          reason={t(list.refreshErrorKey)}
          onRefresh={list.reload}
          isRefreshing={list.isFetching}
        />
      ) : null}

      {list.status === 'loading' ? (
        <LoadingState label={t('__feature__.list.loading')} />
      ) : null}

      {list.loadErrorKey ? (
        <ErrorState
          title={t('__feature__.list.errorTitle')}
          description={t(list.loadErrorKey)}
          onRetry={list.reload}
          isRetrying={list.isFetching}
        />
      ) : null}

      {list.status === 'empty' ? (
        <EmptyState
          title={t('__feature__.list.emptyTitle')}
          description={t('__feature__.list.emptyDescription')}
          // gen:write-start
          action={createButton}
          // gen:write-end
        />
      ) : null}

      {list.status === 'noMatches' ? (
        <EmptyState
          title={t('__feature__.list.noMatchesTitle')}
          description={t('__feature__.list.noMatchesDescription')}
          action={
            <Button
              isCompact
              size="small"
              variant="secondary"
              label={t('__feature__.filters.clear')}
              onClick={() => onCriteriaChange({ q: '', status: 'all' })}
            />
          }
        />
      ) : null}

      {list.status === 'ready' ? (
        <>
          <DataTable
            label={t('__feature__.title')}
            columns={columns}
            rows={list.rows}
            getRowKey={(record) => record.id}
            sort={criteria.sort}
            onSortChange={(sort) => onCriteriaChange({ sort })}
            isBusy={list.isReplacing}
          />
          <Pagination
            page={criteria.page}
            pageCount={list.pageCount}
            onPageChange={(page) => onCriteriaChange({ page })}
          />
        </>
      ) : null}
      {/* gen:write-start */}

      <__Entity__Dialogs
        action={action}
        onClose={() => setAction(null)}
        fallbackFocus={() => createRef.current}
      />
      {/* gen:write-end */}
    </___Feature__CollectionRoot>
  );
};
