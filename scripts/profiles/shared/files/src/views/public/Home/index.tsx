import { PageHeader } from 'components/PageHeader';
import { appConfig } from 'config';
import { useI18n } from 'i18n/provider';

import { PublicPageLayout } from '../common/PublicPageLayout';
import { _HomeRoot } from './styles';

/**
 * The start page (paths.index): open to everyone. Replace it with yours;
 * docs/recipes/design-from-brief.md helps to decide what it should say.
 */
export function Home() {
  const { t } = useI18n();
  return (
    <PublicPageLayout>
      <_HomeRoot width="text">
        <PageHeader
          title={t('public.home.title', { name: appConfig.appName })}
          description={t('public.home.intro')}
        />
      </_HomeRoot>
    </PublicPageLayout>
  );
}
