import { useState } from 'react';

import { Field } from 'components/Form/Field';
import { Input } from 'components/Form/Input';
import { Text } from 'components/Text';
import { formatCurrency } from 'i18n';
import { useI18n } from 'i18n/provider';

type Props = {
  /** Localized: t('items.fields.price'). */
  label: string;
  /** What the API stores: whole cents, so nothing is lost in rounding. */
  onAmount: (cents: number | null) => void;
};

/** Separators follow the interface language, the currency does not. */
export const PriceField = ({ label, onAmount }: Props) => {
  const { lang } = useI18n();
  const [amount, setAmount] = useState<number | null>(null);
  return (
    <>
      <Field label={label} required>
        {(control) => (
          <Input
            {...control}
            format="currency"
            currency="BRL"
            inputMode="decimal"
            value={amount}
            onValueChange={(value) => {
              setAmount(value);
              onAmount(value === null ? null : Math.round(value * 100));
            }}
          />
        )}
      </Field>
      {/* Showing an amount is formatting, not a field: R$ 1.234,50 */}
      <Text numeric="tabular">
        {formatCurrency(amount ?? 0, { locale: lang, currency: 'BRL' })}
      </Text>
    </>
  );
};
