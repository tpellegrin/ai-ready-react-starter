import { Text } from 'components/Text';
import { OrderForm } from 'features/orders';
import { useI18n } from 'i18n/provider';

import { UserPageLayout } from '../common/UserPageLayout';

/** Where the order desk enters what people order by phone (paths.newOrder). */
export function NewOrder() {
  const { t } = useI18n();
  return (
    <UserPageLayout title={t('user.newOrder.title')}>
      <Text color="secondary">{t('user.newOrder.intro')}</Text>
      <OrderForm />
    </UserPageLayout>
  );
}
