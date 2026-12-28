import { z } from 'zod';

import { requiredValue } from 'forms';

export const customerSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  city: z.string(),
});
export type Customer = z.infer<typeof customerSchema>;

/** The best matches, and how many there are in all. */
export const customerMatchesSchema = z.object({
  items: z.array(customerSchema),
  total: z.number().int().nonnegative(),
});

export const orderSchema = z.object({
  id: z.string().min(1),
  number: z.string(),
});
export type Order = z.infer<typeof orderSchema>;

/** Codes of the server's own rules. */
export const ORDER_ERROR_KEYS = {
  onHold: 'orders.errors.onHold',
} as const;

export const orderFormSchema = z
  .object({
    customer: requiredValue(customerSchema),
    note: z.string().trim().max(200, 'tooLong'),
  })
  .transform(({ customer, note }) => ({ customerId: customer.id, note }));
export type OrderFormValues = z.input<typeof orderFormSchema>;
/** Request body of a new order. */
export type OrderInput = z.output<typeof orderFormSchema>;
