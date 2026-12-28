import { StatusLabel, type StatusTone } from 'components/StatusLabel';
import { useI18n } from 'i18n/provider';

import type { InvoiceStatus } from '../../model';

const TONES: Record<InvoiceStatus, StatusTone> = {
  draft: 'neutral',
  sent: 'info',
  overdue: 'error',
  paid: 'success',
};

/** The same words and colours wherever an invoice's state is shown. */
export const InvoiceStatusLabel = ({ status }: { status: InvoiceStatus }) => {
  const { t } = useI18n();
  return (
    <StatusLabel tone={TONES[status]}>
      {t(`invoices.status.${status}`)}
    </StatusLabel>
  );
};
