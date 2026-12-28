/** @vitest-environment jsdom */
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { z } from 'zod';

import { ApiError } from 'api/http';
import { translate } from 'i18n';
import { I18nProvider } from 'i18n/provider';

import {
  applyServerErrors,
  applyServerFieldErrors,
  getFormErrorKey,
  requiredValue,
  useFieldErrorMessage,
} from './index';

const validationError = (errors: Record<string, string[]>) =>
  new ApiError({
    kind: 'http',
    method: 'POST',
    url: '/api/items',
    status: 422,
    body: { title: 'Validation failed', status: 422, errors },
  });

describe('applyServerFieldErrors', () => {
  it('sets each known field error from a 422 and focuses only the first', () => {
    const setError = vi.fn();
    const applied = applyServerFieldErrors(
      validationError({ name: ['taken'], quantity: ['max'], other: ['x'] }),
      setError,
      ['name', 'quantity'],
    );

    expect(applied).toBe(true);
    expect(setError).toHaveBeenNthCalledWith(
      1,
      'name',
      { type: 'server', message: 'taken' },
      { shouldFocus: true },
    );
    expect(setError).toHaveBeenNthCalledWith(
      2,
      'quantity',
      { type: 'server', message: 'max' },
      { shouldFocus: false },
    );
  });

  it('returns false for errors without usable field errors', () => {
    const setError = vi.fn();
    expect(applyServerFieldErrors(new Error('boom'), setError, ['name'])).toBe(
      false,
    );
    expect(
      applyServerFieldErrors(validationError({ other: ['taken'] }), setError, [
        'name',
      ]),
    ).toBe(false);
    expect(
      applyServerFieldErrors(
        new ApiError({ kind: 'http', method: 'POST', url: '/x', status: 500 }),
        setError,
        ['name'],
      ),
    ).toBe(false);
    expect(setError).not.toHaveBeenCalled();
  });
});

describe('fields the API names differently', () => {
  const fields = { customerId: 'customer', name: 'name' } as const;

  it("puts the server's code next to the form's field", () => {
    const setError = vi.fn();
    const key = applyServerErrors(
      validationError({ customerId: ['onHold'] }),
      setError,
      fields,
    );
    expect(key).toBe('forms.errors.summary');
    expect(setError).toHaveBeenCalledExactlyOnceWith(
      'customer',
      { type: 'server', message: 'onHold' },
      { shouldFocus: true },
    );
  });

  it("does not mistake the form's name for the server's", () => {
    const setError = vi.fn();
    const key = applyServerErrors(
      validationError({ customer: ['invalid'] }),
      setError,
      fields,
    );
    expect(key).toBe('forms.errors.unknownFields');
    expect(setError).not.toHaveBeenCalled();
  });
});

describe('requiredValue', () => {
  const schema = z.object({
    quantity: requiredValue(z.number().min(1, 'min')),
  });
  const codes = (quantity: number | null) =>
    schema.safeParse({ quantity }).error?.issues.map(({ message }) => message);

  it('accepts null while editing and asks for a value on submit', () => {
    const empty: z.input<typeof schema> = { quantity: null };
    expect(empty.quantity).toBeNull();
    expect(codes(null)).toEqual(['required']);
    expect(codes(0)).toEqual(['min']);
    const { quantity }: { quantity: number } = schema.parse({ quantity: 3 });
    expect(quantity).toBe(3);
  });
});

describe('form error messages', () => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <I18nProvider initialLocale="en-US">{children}</I18nProvider>
  );

  it('maps codes to keys and unknown codes to the generic message', () => {
    expect(getFormErrorKey('required')).toBe('forms.errors.required');
    expect(getFormErrorKey('toString')).toBe('forms.errors.invalid');
  });

  it("explains a feature's own codes, and the shared ones as before", () => {
    const ownKeys = { onHold: 'errors.outdated.title' } as const;
    const { result } = renderHook(() => useFieldErrorMessage(ownKeys), {
      wrapper,
    });
    expect(result.current({ message: 'onHold' })).toBe(
      translate('en-US', ownKeys.onHold),
    );
    expect(result.current({ message: 'required' })).toBe(
      'This field is required.',
    );
    // Not a code of anybody, although every object has one.
    expect(result.current({ message: 'constructor' })).toBe(
      translate('en-US', 'forms.errors.invalid'),
    );
  });

  it('translates a field error code, and nothing for no error', () => {
    const { result } = renderHook(() => useFieldErrorMessage(), { wrapper });
    expect(result.current({ message: 'taken' })).toBe(
      'This is already in use.',
    );
    expect(result.current({ message: 'surprise' })).toBe(
      'Enter a valid value.',
    );
    expect(result.current(undefined)).toBeUndefined();
    expect(result.current({})).toBeUndefined();
  });
});
