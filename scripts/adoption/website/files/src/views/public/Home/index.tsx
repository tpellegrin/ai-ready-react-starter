import { ButtonLink } from 'components/Button';
import { LinkBase } from 'components/LinkBase';
import { PageTitle } from 'components/PageTitle';
import { Section } from 'components/Section';
import { Text } from 'components/Text';
import { paths } from 'globals/paths';
import { useI18n } from 'i18n/provider';

import { formatPrice, PRICES } from '../common/prices';
import { PublicPageLayout } from '../common/PublicPageLayout';
import { Rim } from '../common/Rim';
import { Seat } from '../common/Seat';
import {
  _HomeActions,
  _HomeClosing,
  _HomeClosingSeat,
  _HomeClosingWords,
  _HomeKind,
  _HomeKinds,
  _HomeKindsHeading,
  _HomeOpening,
  _HomeOpeningSeat,
  _HomeOpeningWords,
  _HomeWarning,
  _HomeWarnings,
} from './styles';

const KINDS = ['holes', 'groove'] as const;
const WARNINGS = ['kneel', 'dry', 'varnish'] as const;

/**
 * The start page (paths.index), for someone with a broken cane chair: it can
 * be saved, this is how, this is what it costs, write to us.
 */
export function Home() {
  const { t, lang } = useI18n();
  return (
    <PublicPageLayout>
      <PageTitle>{t('public.home.name')}</PageTitle>
      <_HomeOpening tone="accent" aria-labelledby="opening">
        <_HomeOpeningWords>
          <Text as="h1" id="opening" variant="accentXl">
            {t('public.home.title')}
          </Text>
          <Text variant="bodyLg">{t('public.home.intro')}</Text>
          <_HomeActions>
            <ButtonLink
              isCompact
              to={paths.ask}
              label={t('public.common.askForPrice')}
            />
            <LinkBase to={paths.weaving}>{t('public.home.seeHow')}</LinkBase>
          </_HomeActions>
        </_HomeOpeningWords>
        <_HomeOpeningSeat>
          <Seat state="torn" />
        </_HomeOpeningSeat>
      </_HomeOpening>

      <Section aria-labelledby="kinds">
        <_HomeKindsHeading>
          <Text as="h2" id="kinds" variant="accentLg">
            {t('public.home.kinds.title')}
          </Text>
          <Text variant="bodyLg">{t('public.home.kinds.intro')}</Text>
        </_HomeKindsHeading>
        <_HomeKinds>
          {KINDS.map((kind) => (
            <_HomeKind key={kind}>
              <Rim kind={kind} />
              <Text as="h3" variant="headingMd">
                {t(`public.home.kinds.${kind}.title`)}
              </Text>
              <Text>{t(`public.home.kinds.${kind}.text`)}</Text>
              <Text variant="bodyMdBold">
                {t(`public.home.kinds.${kind}.price`, {
                  price: formatPrice(PRICES[kind], lang),
                })}
              </Text>
            </_HomeKind>
          ))}
        </_HomeKinds>
      </Section>

      <Section tone="inverse" aria-labelledby="warnings">
        <Text as="h2" id="warnings" variant="headingMd">
          {t('public.home.warnings.title')}
        </Text>
        <_HomeWarnings>
          {WARNINGS.map((warning) => (
            <_HomeWarning key={warning}>
              <Text as="h3" variant="accentLg" color="onDarkSecondary">
                {t(`public.home.warnings.${warning}.title`)}
              </Text>
              <Text>{t(`public.home.warnings.${warning}.text`)}</Text>
            </_HomeWarning>
          ))}
        </_HomeWarnings>
      </Section>

      <_HomeClosing tone="accent" aria-labelledby="closing">
        <_HomeClosingSeat>
          <Seat state="counted" />
        </_HomeClosingSeat>
        <_HomeClosingWords>
          <Text as="h2" id="closing" variant="accentLg">
            {t('public.home.closing.title')}
          </Text>
          <Text variant="bodyLg">{t('public.home.closing.text')}</Text>
          <ButtonLink
            isCompact
            to={paths.ask}
            label={t('public.common.askForPrice')}
          />
        </_HomeClosingWords>
      </_HomeClosing>
    </PublicPageLayout>
  );
}
