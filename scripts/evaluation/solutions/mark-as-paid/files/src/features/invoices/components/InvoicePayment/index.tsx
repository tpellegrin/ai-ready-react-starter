import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { Button } from 'components/Button';
import { Field } from 'components/Form/Field';
import { Input } from 'components/Form/Input';
import { InlineAlert } from 'components/InlineAlert';
import { toPlainDate, useFieldErrorMessage, useFormSubmission } from 'forms';
import { useI18n } from 'i18n/provider';

import {
  INVOICE_ERROR_KEYS,
  paymentSchema,
  type Invoice,
  type PaymentInput,
} from '../../model';
import { usePayInvoice } from '../../queries';

import { _InvoicePaymentActions, _InvoicePaymentRoot } from './styles';

type Props = {
  record: Invoice;
  onSaved: () => void;
  onCancel: () => void;
  onSubmittingChange: (isSubmitting: boolean) => void;
};

/** The day the money arrived, which is final. */
export const InvoicePayment = ({
  record,
  onSaved,
  onCancel,
  onSubmittingChange,
}: Props) => {
  const { t } = useI18n();
  const fieldError = useFieldErrorMessage(INVOICE_ERROR_KEYS);
  const pay = usePayInvoice();
  const today = toPlainDate(new Date());

  const form = useForm<PaymentInput>({
    resolver: zodResolver(paymentSchema),
    defaultValues: { paidOn: today },
  });
  const { onSubmit, isSubmitting, formErrorKey } = useFormSubmission({
    form,
    fields: ['paidOn'],
    submit: (input) => pay.mutateAsync({ id: record.id, input }),
    onSuccess: onSaved,
    onSubmittingChange,
  });

  return (
    <_InvoicePaymentRoot noValidate onSubmit={onSubmit}>
      {formErrorKey ? (
        <InlineAlert tone="error">{t(formErrorKey)}</InlineAlert>
      ) : null}

      <Field
        label={t('invoices.fields.paidOn')}
        error={fieldError(form.formState.errors.paidOn)}
        required
      >
        {(control) => (
          <Input
            {...control}
            {...form.register('paidOn')}
            type="date"
            max={today}
          />
        )}
      </Field>

      <_InvoicePaymentActions>
        <Button
          isCompact
          variant="secondary"
          label={t('common.actions.cancel')}
          disabled={isSubmitting}
          onClick={onCancel}
        />
        <Button
          isCompact
          type="submit"
          label={t('common.actions.save')}
          isPending={isSubmitting}
          pendingLabel={t('common.status.saving')}
        />
      </_InvoicePaymentActions>
    </_InvoicePaymentRoot>
  );
};
