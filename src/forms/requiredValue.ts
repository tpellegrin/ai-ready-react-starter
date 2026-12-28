import { z } from 'zod';

/**
 * For a control that starts out with nothing: a number (`Input format`), a
 * chosen option (`Combobox`). `null` while editing, reported as `required`
 * on submit, and never `null` in the result.
 *
 * ```ts
 * z.object({ quantity: requiredValue(z.number().int('integer').min(1, 'min')) })
 * ```
 */
export const requiredValue = <TSchema extends z.ZodType>(schema: TSchema) =>
  schema.nullable().transform((value, context) => {
    if (value === null) {
      context.addIssue({ code: 'custom', message: 'required' });
      return z.NEVER;
    }
    return value as NonNullable<typeof value>;
  });
