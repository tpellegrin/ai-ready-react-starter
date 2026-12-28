import { Button } from 'components/Button';
import { useI18n } from 'i18n/provider';

import { _PaginationRoot, _PaginationStatus } from './styles';

type Props = {
  /** Current page, from 1. */
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  /** Accessible name when a page has several lists. Defaults to "Pages". */
  label?: string | undefined;
};

/**
 * Previous/next through a paged list, with the position announced. The
 * buttons stay focusable at either end, so paging by keyboard never loses
 * its place. Renders nothing for a single page.
 */
export const Pagination = ({ page, pageCount, onPageChange, label }: Props) => {
  const { t } = useI18n();
  if (pageCount <= 1) return null;
  return (
    <_PaginationRoot aria-label={label ?? t('common.pagination.label')}>
      <Button
        isCompact
        size="small"
        variant="secondary"
        label={t('common.pagination.previous')}
        aria-disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
      />
      <_PaginationStatus role="status">
        {t('common.pagination.status', { page, pages: pageCount })}
      </_PaginationStatus>
      <Button
        isCompact
        size="small"
        variant="secondary"
        label={t('common.pagination.next')}
        aria-disabled={page >= pageCount}
        onClick={() => onPageChange(page + 1)}
      />
    </_PaginationRoot>
  );
};
