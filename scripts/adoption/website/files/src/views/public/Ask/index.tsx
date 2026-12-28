import { useState } from 'react';

import { ButtonLink } from 'components/Button';
import { Field } from 'components/Form/Field';
import { Input } from 'components/Form/Input';
import { RadioGroup } from 'components/Form/RadioGroup';
import { PageTitle } from 'components/PageTitle';
import { OnTone } from 'components/Section';
import { Text } from 'components/Text';
import { useI18n } from 'i18n/provider';

import { formatPrice, MAIL } from '../common/prices';
import { PublicPageLayout } from '../common/PublicPageLayout';
import { Rim } from '../common/Rim';
import { Seat } from '../common/Seat';
import {
  estimateOf,
  HOLES,
  isPlausible,
  KINDS,
  mailTo,
  type Kind,
} from './logic';
import {
  _AskDrawing,
  _AskEstimate,
  _AskNumber,
  _AskOpening,
  _AskQuestions,
  _AskRoot,
} from './styles';

/**
 * What it costs (paths.ask): two questions, an estimate that follows the
 * answers, and an e-mail with both. Nothing is sent from here.
 */
export function Ask() {
  const { t, lang } = useI18n();
  const [kind, setKind] = useState<Kind>('holes');
  const [holes, setHoles] = useState<number | null>(null);
  const [isChecked, setIsChecked] = useState(false);

  const estimate = estimateOf(kind, holes);
  const price = estimate === null ? null : formatPrice(estimate, lang);
  const isOdd = kind === 'holes' && holes !== null && !isPlausible(holes);

  const letter = mailTo(t('public.ask.mail.subject'), [
    t('public.ask.mail.greeting'),
    '',
    t('public.ask.mail.request'),
    `${t('public.ask.kind.legend')} ${t(`public.ask.kind.${kind}`)}`,
    ...(kind === 'holes' && holes !== null
      ? [`${t('public.ask.holes.label')} ${holes}`]
      : []),
    ...(price ? [`${t('public.ask.estimate.label')}: ${price}`] : []),
    '',
    t('public.ask.mail.photo'),
  ]);

  return (
    <PublicPageLayout>
      <PageTitle>{t('public.nav.ask')}</PageTitle>
      <_AskRoot>
        <OnTone tone="accent">
          <_AskOpening>
            <Text as="h1" variant="accentLg">
              {t('public.ask.title')}
            </Text>
            <Text variant="bodyLg">{t('public.ask.intro')}</Text>
            <_AskDrawing>
              {kind === 'unsure' ? <Seat state="torn" /> : <Rim kind={kind} />}
            </_AskDrawing>
          </_AskOpening>
        </OnTone>
        <_AskQuestions>
          <RadioGroup
            legend={t('public.ask.kind.legend')}
            name="kind"
            options={KINDS.map((value) => ({
              value,
              label: t(`public.ask.kind.${value}`),
            }))}
            value={kind}
            onChange={setKind}
          />
          {kind === 'holes' ? (
            <Field
              label={t('public.ask.holes.label')}
              description={t('public.ask.holes.hint')}
              error={
                isChecked && isOdd
                  ? t('public.ask.holes.odd', HOLES)
                  : undefined
              }
            >
              {(control) => (
                <_AskNumber>
                  <Input
                    {...control}
                    format="number"
                    inputMode="numeric"
                    value={holes}
                    onValueChange={setHoles}
                    onBlur={() => setIsChecked(true)}
                  />
                </_AskNumber>
              )}
            </Field>
          ) : null}
          <_AskEstimate>
            <Text variant="bodyMdBold">{t('public.ask.estimate.label')}</Text>
            <output>
              {price ? (
                <Text as="span" variant="headingXl">
                  {price}
                </Text>
              ) : null}
              <Text as="span">
                {t(
                  price
                    ? `public.ask.estimate.${kind === 'groove' ? 'groove' : 'holes'}`
                    : `public.ask.estimate.${kind === 'unsure' ? 'unsure' : 'open'}`,
                )}
              </Text>
            </output>
          </_AskEstimate>
          <ButtonLink isCompact href={letter} label={t('public.ask.write')} />
          <Text variant="captionMd" color="secondary">
            {t('public.ask.writeHint', { mail: MAIL })}
          </Text>
        </_AskQuestions>
      </_AskRoot>
    </PublicPageLayout>
  );
}
