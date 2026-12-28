import { ButtonLink } from 'components/Button';
import { RadioGroup } from 'components/Form/RadioGroup';
import { PageTitle } from 'components/PageTitle';
import { Text } from 'components/Text';
import { appConfig } from 'config';
import { LayoutHeader } from 'containers/Layouts/common/LayoutHeader';
import { MainLayout } from 'containers/Layouts/MainLayout';
import { paths } from 'globals/paths';
import { useI18n } from 'i18n/provider';

import { AccountLink } from '../common/AccountLink';
import { usePricing, type BillingPeriod } from './logic';
import {
  _PricingBadge,
  _PricingBilling,
  _PricingBrand,
  _PricingCard,
  _PricingCheck,
  _PricingContent,
  _PricingFeatures,
  _PricingHero,
  _PricingMark,
  _PricingPlans,
  _PricingPrice,
} from './styles';

const SALES_EMAIL = 'mailto:sales@ledgerly.example';

/**
 * Public pricing page (paths.pricing): three plans and the billing period.
 * The design has a header of its own, without the site's navigation, so the
 * page composes MainLayout, which owns the `main` landmark and scrolling.
 */
export function Pricing() {
  const { t } = useI18n();
  const pricing = usePricing();

  return (
    <MainLayout
      showFooter={false}
      header={
        <LayoutHeader
          Left={
            <_PricingBrand>
              <_PricingMark aria-hidden="true" />
              <Text variant="headingXsBold">{appConfig.appName}</Text>
            </_PricingBrand>
          }
          Right={<AccountLink />}
        />
      }
    >
      <_PricingContent>
        <_PricingHero>
          <PageTitle>{t('public.pricing.title')}</PageTitle>
          <Text as="h1" variant="headingXl" align="center">
            {t('public.pricing.title')}
          </Text>
          <Text as="p" color="secondary" align="center">
            {t('public.pricing.intro')}
          </Text>
        </_PricingHero>

        <_PricingBilling>
          <RadioGroup<BillingPeriod>
            legend={t('public.pricing.billing.legend')}
            name="billing-period"
            value={pricing.period}
            onChange={pricing.setPeriod}
            options={[
              { value: 'monthly', label: t('public.pricing.billing.monthly') },
              {
                value: 'yearly',
                label: t('public.pricing.billing.yearly'),
                description: t('public.pricing.billing.yearlyHint'),
              },
            ]}
          />
        </_PricingBilling>

        <_PricingPlans aria-label={t('public.pricing.plans.label')}>
          {pricing.plans.map((plan) => {
            const headingId = `plan-${plan.id}`;
            return (
              <li key={plan.id}>
                <article aria-labelledby={headingId}>
                  <_PricingCard
                    $popular={plan.popular}
                    backgroundColor="raised"
                    borderRadius="md"
                    px="lg"
                    py="lg"
                  >
                    {plan.popular ? (
                      <_PricingBadge as="p" variant="captionMdBold">
                        {t('public.pricing.plans.popular')}
                      </_PricingBadge>
                    ) : null}
                    <Text as="h2" id={headingId} variant="headingSm">
                      {t(`public.pricing.plans.${plan.id}.name`)}
                    </Text>
                    <Text as="p" color="secondary">
                      {t(`public.pricing.plans.${plan.id}.description`)}
                    </Text>
                    <_PricingPrice>
                      <Text as="span" variant="headingXl" numeric="tabular">
                        {plan.price}
                      </Text>
                      <Text as="span" color="secondary">
                        {plan.isFree
                          ? t('public.pricing.plans.perMonth')
                          : t('public.pricing.plans.perUserMonth')}
                      </Text>
                    </_PricingPrice>
                    <Text as="p" variant="captionMd" color="secondary">
                      {plan.isFree
                        ? t('public.pricing.plans.free')
                        : pricing.period === 'yearly'
                          ? t('public.pricing.plans.billedYearly', {
                              total: plan.yearlyTotal,
                            })
                          : t('public.pricing.plans.billedMonthly')}
                    </Text>
                    <ButtonLink
                      variant={plan.popular ? 'primary' : 'secondary'}
                      label={t(`public.pricing.plans.${plan.id}.cta`)}
                      {...(plan.id === 'business'
                        ? { href: SALES_EMAIL }
                        : { to: paths.signIn })}
                    />
                    <_PricingFeatures>
                      {plan.features.map((feature) => (
                        <li key={feature}>
                          <_PricingCheck aria-hidden="true">✓</_PricingCheck>
                          <Text>{t(feature)}</Text>
                        </li>
                      ))}
                    </_PricingFeatures>
                  </_PricingCard>
                </article>
              </li>
            );
          })}
        </_PricingPlans>

        <Text as="p" variant="captionMd" color="tertiary" align="center">
          {t('public.pricing.footnote')}
        </Text>
      </_PricingContent>
    </MainLayout>
  );
}
