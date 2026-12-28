import type { ReactNode } from 'react';

import { Container } from 'components/Container';
import { LanguageSelector } from 'components/LanguageSelector';
import { LinkBase } from 'components/LinkBase';
import { SiteHeader, SiteHeaderLink } from 'components/SiteHeader';
import { Text } from 'components/Text';
import { appConfig } from 'config';
import { SiteLayout } from 'containers/Layouts/SiteLayout';
import { paths } from 'globals/paths';
import { useI18n } from 'i18n/provider';
// starter:session-start
import { AccountLink } from 'views/public/common/AccountLink';
// starter:session-end

import { _PublicPageLayoutFooter } from './styles';

/**
 * Header and footer of the pages everyone can open. The page itself brings
 * its sections, each with a Container for its content, and its one `h1`.
 */
export const PublicPageLayout = ({ children }: { children: ReactNode }) => {
  const { t } = useI18n();
  return (
    <SiteLayout
      header={
        <SiteHeader
          brand={<LinkBase to={paths.index}>{appConfig.appName}</LinkBase>}
          label={t('public.nav.label')}
          links={
            <>
              <SiteHeaderLink to={paths.index} end>
                {t('public.nav.home')}
              </SiteHeaderLink>
              {/* starter:gen public-nav (`pnpm gen view --group public --nav` adds links above) */}
            </>
          }
          // starter:session-start
          tools={<AccountLink />}
          // starter:session-end
        />
      }
      footer={
        <Container as="footer">
          <_PublicPageLayoutFooter>
            <Text variant="captionMd" color="secondary">
              {appConfig.appName}
            </Text>
            <LanguageSelector />
          </_PublicPageLayoutFooter>
        </Container>
      }
    >
      {children}
    </SiteLayout>
  );
};
