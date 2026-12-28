// @fixture-path src/views/__arch__/ComposedPage.tsx
// @expect none
// Route composition may use layouts (shell), shared UI, addresses and i18n.
import { ButtonLink } from 'components/Button';
import { MainLayout } from 'containers/Layouts/MainLayout';
import { Redirect } from 'globals/navigation/Redirect';
import { paths } from 'globals/paths';
import { useI18n } from 'i18n/provider';

export const MovedPage = () => <Redirect to={paths.index} />;

export const ComposedPage = () => {
  const { t } = useI18n();
  return (
    <MainLayout>
      <ButtonLink to={paths.index} label={t('common.actions.close')} />
    </MainLayout>
  );
};
