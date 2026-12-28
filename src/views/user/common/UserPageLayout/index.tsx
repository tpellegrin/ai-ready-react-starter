import type { ReactNode } from 'react';

import { Button } from 'components/Button';
import { InlineAlert } from 'components/InlineAlert';
import { LanguageSelector } from 'components/LanguageSelector';
import { LinkBase } from 'components/LinkBase';
import { PageHeader } from 'components/PageHeader';
import { SiteHeader, SiteHeaderLink } from 'components/SiteHeader';
import { appConfig } from 'config';
import { MainLayout } from 'containers/Layouts/MainLayout';
import { paths } from 'globals/paths';
import { useI18n } from 'i18n/provider';

import { useSignOut } from './logic';
import { _UserPageLayoutContent } from './styles';

type Props = {
  /**
   * Page heading (the page's h1). Leave it out when the content brings its
   * own, e.g. a detail feature whose PageHeader names the record.
   */
  title?: string | undefined;
  /** `wide` for tables and dashboards; the default suits text and forms. */
  width?: 'text' | 'wide' | undefined;
  children: ReactNode;
};

/**
 * Shell for signed-in pages: a header (product name, navigation, language,
 * sign-out) and a scrolling content column (MainLayout owns scrolling).
 */
export const UserPageLayout = ({ title, width = 'text', children }: Props) => {
  const { t } = useI18n();
  const { isSigningOut, signOutErrorKey, handleSignOut } = useSignOut();

  return (
    <MainLayout
      showFooter={false}
      header={
        <SiteHeader
          brand={<LinkBase to={paths.dashboard}>{appConfig.appName}</LinkBase>}
          label={t('user.nav.label')}
          links={
            <>
              <SiteHeaderLink to={paths.dashboard} end>
                {t('user.nav.dashboard')}
              </SiteHeaderLink>
              {/* starter:reference-start */}
              <SiteHeaderLink to={paths.resources}>
                {t('user.nav.resources')}
              </SiteHeaderLink>
              {/* starter:reference-end */}
              {/* starter:gen user-nav (`pnpm gen view --nav` adds links above) */}
            </>
          }
          tools={
            <>
              <LanguageSelector />
              <Button
                isCompact
                size="small"
                variant="secondary"
                label={t('user.nav.signOut')}
                isPending={isSigningOut}
                pendingLabel={t('auth.signOut.pending')}
                onClick={handleSignOut}
              />
            </>
          }
        />
      }
    >
      <_UserPageLayoutContent $width={width}>
        {signOutErrorKey ? (
          <InlineAlert tone="error">{t(signOutErrorKey)}</InlineAlert>
        ) : null}
        {title ? <PageHeader title={title} /> : null}
        {children}
      </_UserPageLayoutContent>
    </MainLayout>
  );
};
