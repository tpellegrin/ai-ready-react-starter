import { ButtonLink } from 'components/Button';
import { PageTitle } from 'components/PageTitle';
import { Section } from 'components/Section';
import { Text } from 'components/Text';
import { paths } from 'globals/paths';
import { useI18n } from 'i18n/provider';

import { PublicPageLayout } from '../common/PublicPageLayout';
import { WeaveBand } from '../common/Weave';
import {
  _WeavingClosing,
  _WeavingDrawing,
  _WeavingNumber,
  _WeavingOpening,
  _WeavingStep,
  _WeavingSteps,
  _WeavingWork,
} from './styles';

const STEPS = [1, 2, 3, 4, 5, 6] as const;

/**
 * How a seat is woven (paths.weaving): one long piece of cane down the page
 * that gains a layer with every step.
 */
export function Weaving() {
  const { t } = useI18n();
  return (
    <PublicPageLayout>
      <PageTitle>{t('public.nav.weaving')}</PageTitle>
      <Section tone="accent">
        <_WeavingOpening>
          <Text as="h1" variant="accentLg">
            {t('public.weaving.title')}
          </Text>
          <Text variant="bodyLg">{t('public.weaving.intro')}</Text>
        </_WeavingOpening>
      </Section>
      <_WeavingWork>
        <_WeavingDrawing>
          <WeaveBand parts={STEPS} />
        </_WeavingDrawing>
        <_WeavingSteps>
          {STEPS.map((step) => (
            <_WeavingStep key={step}>
              <Text as="h2" variant="headingLg">
                <_WeavingNumber aria-hidden="true">{step}</_WeavingNumber>
                {t(`public.weaving.steps.${step}.title`)}
              </Text>
              <Text>{t(`public.weaving.steps.${step}.text`)}</Text>
            </_WeavingStep>
          ))}
        </_WeavingSteps>
      </_WeavingWork>
      <Section tone="inverse">
        <_WeavingClosing>
          <Text as="h2" variant="accentLg" color="onDarkSecondary">
            {t('public.weaving.closing.title')}
          </Text>
          <Text variant="bodyLg">{t('public.weaving.closing.text')}</Text>
          <ButtonLink
            isCompact
            to={paths.ask}
            label={t('public.common.askForPrice')}
          />
        </_WeavingClosing>
      </Section>
    </PublicPageLayout>
  );
}
