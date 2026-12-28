import { formatCurrency, formatNumber } from 'i18n';
import { useI18n } from 'i18n/provider';

import { CURRENCY, type InvoiceTotals as Totals } from '../../model';

import { _InvoiceTotalsItem, _InvoiceTotalsRoot } from './styles';

type Props = { totals: Totals };

/** What is owed, over all invoices: the reason to open this page. */
export const InvoiceTotals = ({ totals }: Props) => {
  const { t, lang } = useI18n();
  const euros = (cents: number) =>
    formatCurrency(cents / 100, { locale: lang, currency: CURRENCY });
  return (
    <_InvoiceTotalsRoot>
      <_InvoiceTotalsItem>
        <dt>{t('invoices.totals.outstanding')}</dt>
        <dd>{euros(totals.outstandingCents)}</dd>
      </_InvoiceTotalsItem>
      <_InvoiceTotalsItem $isUrgent={totals.overdueCents > 0}>
        <dt>{t('invoices.totals.overdue')}</dt>
        <dd>{euros(totals.overdueCents)}</dd>
      </_InvoiceTotalsItem>
      <_InvoiceTotalsItem>
        <dt>{t('invoices.totals.drafts')}</dt>
        <dd>{formatNumber(totals.drafts, { locale: lang })}</dd>
      </_InvoiceTotalsItem>
    </_InvoiceTotalsRoot>
  );
};
