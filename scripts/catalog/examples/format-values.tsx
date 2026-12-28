import {
  formatCurrency,
  formatDate,
  formatFileSize,
  formatNumber,
  formatPercent,
} from 'i18n';
import { useI18n } from 'i18n/provider';

/** pt-BR: 1 de mai. de 2026 · R$ 1.234,50 · 12.000 · 8% · 2,4 kB */
export const FormattedValues = () => {
  // Reading the language makes the component follow a change of language.
  const { lang: locale } = useI18n();
  return (
    <ul>
      <li>{formatDate('2026-05-01', { locale })}</li>
      <li>{formatCurrency(1234.5, { locale, currency: 'BRL' })}</li>
      <li>{formatNumber(12_000, { locale })}</li>
      <li>{formatPercent(0.08)}</li>
      <li>{formatFileSize(2_400, { locale })}</li>
    </ul>
  );
};
