import { Button } from 'components/Button';
import { InlineAlert } from 'components/InlineAlert';
import { useI18n } from 'i18n/provider';

type Props = {
  /** Localized reason, e.g. t(getErrorMessageKey(view.refreshError)). */
  reason: string;
  /** Reads again. Must never repeat a write. */
  onRefresh: () => void;
  isRefreshing?: boolean | undefined;
};

/**
 * Shown above data that is still useful although its last refresh failed
 * (describeQuery: `refreshError`). For a load that never worked, use
 * ErrorState instead.
 */
export const OutdatedNotice = ({
  reason,
  onRefresh,
  isRefreshing = false,
}: Props) => {
  const { t } = useI18n();
  return (
    <InlineAlert
      tone="warning"
      title={t('common.outdated.title')}
      actions={
        <Button
          isCompact
          size="small"
          variant="secondary"
          label={t('common.outdated.refresh')}
          isPending={isRefreshing}
          onClick={onRefresh}
        />
      }
    >
      {reason}
    </InlineAlert>
  );
};
