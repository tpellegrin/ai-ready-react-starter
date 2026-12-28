import { useState } from 'react';

import { Field } from 'components/Form/Field';
import { Input } from 'components/Form/Input';
import { toPlainDate } from 'forms';

type Props = {
  /** Localized: t('visits.fields.day'). */
  label: string;
  onDay: (day: string) => void;
};

/**
 * A day is text, "2026-05-04", from the field to the API, and compares as
 * text. In a form's schema: `z.iso.date('required')`, and for a rule such as
 * "not in the future" a code of your own:
 * `.refine((day) => day <= toPlainDate(new Date()), 'future')`.
 */
export const DayField = ({ label, onDay }: Props) => {
  const today = toPlainDate(new Date());
  const [day, setDay] = useState(today);
  return (
    <Field label={label} required>
      {(control) => (
        <Input
          {...control}
          type="date"
          max={today}
          value={day}
          onChange={({ target }) => {
            setDay(target.value);
            onDay(target.value);
          }}
        />
      )}
    </Field>
  );
};
