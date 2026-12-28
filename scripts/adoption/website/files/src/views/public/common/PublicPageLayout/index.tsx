import type { ReactNode } from 'react';

import { Container } from 'components/Container';
import { LanguageSelector } from 'components/LanguageSelector';
import { LinkBase } from 'components/LinkBase';
import { OnTone } from 'components/Section';
import { SiteHeader, SiteHeaderLink } from 'components/SiteHeader';
import { Text } from 'components/Text';
import { appConfig } from 'config';
import { SiteLayout } from 'containers/Layouts/SiteLayout';
import { paths } from 'globals/paths';
import { useI18n } from 'i18n/provider';

import { MAIL } from '../prices';
import { _PublicPageLayoutBrand, _PublicPageLayoutFooter } from './styles';

/**
 * Header and footer of the pages everyone can open. The page itself brings
 * its sections, the first one on the accent ground like the header, and its
 * one `h1`.
 */
export const PublicPageLayout = ({ children }: { children: ReactNode }) => {
  const { t } = useI18n();
  return (
    <SiteLayout
      header={
        <OnTone tone="accent">
          <SiteHeader
            brand={
              <_PublicPageLayoutBrand to={paths.index}>
                {appConfig.appName}
              </_PublicPageLayoutBrand>
            }
            label={t('public.nav.label')}
            links={
              <>
                <SiteHeaderLink to={paths.weaving}>
                  {t('public.nav.weaving')}
                </SiteHeaderLink>
                <SiteHeaderLink to={paths.ask}>
                  {t('public.nav.ask')}
                </SiteHeaderLink>
                {/* starter:gen public-nav (`pnpm gen view --group public --nav` adds links above) */}
              </>
            }
          />
        </OnTone>
      }
      footer={
        <Container as="footer">
          <_PublicPageLayoutFooter>
            <Text>
              {t('public.footer.place', { name: appConfig.appName })}
              {' · '}
              <LinkBase href={`mailto:${MAIL}`}>{MAIL}</LinkBase>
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
