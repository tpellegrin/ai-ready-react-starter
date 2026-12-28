import { useNavigate } from 'react-router-dom';

import { AttachmentsUploads } from 'features/attachments';
import { InvoiceRecord } from 'features/invoices';
import { usePathParams } from 'globals/navigation/pathParams';
import { paths } from 'globals/paths';
import { useI18n } from 'i18n/provider';

import { UserPageLayout } from '../common/UserPageLayout';

/**
 * One record's page (paths.invoiceDetail). The address holds its id, so it can be
 * linked and reloaded; the feature brings the h1 (the invoice's number). Two
 * features meet here: they do not know each other.
 */
export function InvoiceDetail() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { id } = usePathParams(paths.invoiceDetail);
  return (
    <UserPageLayout width="wide">
      <InvoiceRecord
        // Another id is another record: nothing carries over between them.
        key={id}
        id={id}
        back={{ to: paths.invoices, label: t('user.invoices.title') }}
        // Replaced, so Back does not return to a record that is gone.
        onDeleted={() => {
          navigate(paths.invoices, { replace: true });
        }}
      >
        <AttachmentsUploads parentId={id} />
      </InvoiceRecord>
    </UserPageLayout>
  );
}
