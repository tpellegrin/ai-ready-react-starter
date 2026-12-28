import { LanguageSelector } from 'components/LanguageSelector';
import { LinkBase } from 'components/LinkBase';
import { SiteHeader, SiteHeaderLink } from 'components/SiteHeader';
import { appConfig } from 'config';

type Props = {
  /** Localized: t('site.nav.label'), … */
  labels: { nav: string; home: string; about: string };
};

/** One row where it fits, a "Menu" button where it does not. */
export const Header = ({ labels }: Props) => (
  <SiteHeader
    brand={<LinkBase to="/">{appConfig.appName}</LinkBase>}
    label={labels.nav}
    links={
      <>
        <SiteHeaderLink to="/" end>
          {labels.home}
        </SiteHeaderLink>
        <SiteHeaderLink to="/about">{labels.about}</SiteHeaderLink>
      </>
    }
    tools={<LanguageSelector />}
  />
);
