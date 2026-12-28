/** @vitest-environment jsdom */
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm } from 'react-hook-form';

import { ApiError } from 'api/http';
import { renderWithProviders } from 'test/utils';
import { useI18n } from 'i18n/provider';

import { useFieldErrorMessage, useFormSubmission } from './index';

type Values = { name: string; note: string };

const failure = (status: number, errors?: Record<string, string[]>) =>
  new ApiError({
    kind: 'http',
    method: 'POST',
    url: '/api/items',
    status,
    body: errors ? { errors } : undefined,
  });

const ItemForm = ({
  submit,
  onSaved,
}: {
  submit: (values: Values) => Promise<string>;
  onSaved: (id: string) => void;
}) => {
  const { t } = useI18n();
  const fieldError = useFieldErrorMessage();
  const form = useForm<Values>({ defaultValues: { name: '', note: '' } });
  const { onSubmit, isSubmitting, formErrorKey } = useFormSubmission({
    form,
    fields: ['name', 'note'],
    submit,
    onSuccess: onSaved,
  });
  return (
    <form onSubmit={onSubmit}>
      {formErrorKey ? <p role="alert">{t(formErrorKey)}</p> : null}
      <input aria-label="Name" {...form.register('name')} />
      <input aria-label="Note" {...form.register('note')} />
      <p>{fieldError(form.formState.errors.name)}</p>
      <button type="submit" aria-disabled={isSubmitting}>
        Save
      </button>
    </form>
  );
};

const type = async (label: string, text: string) =>
  userEvent.type(screen.getByRole('textbox', { name: label }), text);
const save = () => userEvent.click(screen.getByRole('button'));

describe('useFormSubmission', () => {
  it('sends one request for two submissions in a row', async () => {
    let finish: (id: string) => void = () => undefined;
    const submit = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          finish = resolve;
        }),
    );
    const onSaved = vi.fn();
    renderWithProviders(<ItemForm submit={submit} onSaved={onSaved} />);
    const form = screen.getByRole('button').closest('form');
    if (!form) throw new Error('no form');
    // Both events fire before React can render the pending state.
    fireEvent.submit(form);
    fireEvent.submit(form);
    await waitFor(() =>
      expect(screen.getByRole('button')).toHaveAttribute(
        'aria-disabled',
        'true',
      ),
    );
    expect(submit).toHaveBeenCalledTimes(1);
    finish('item-1');
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith('item-1'));
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it.each([
    [{ name: ['taken'] }, 'Please fix the highlighted fields.'],
    [
      { name: ['taken'], ledger: ['closed'] },
      'The server also rejected something this form does not show.',
    ],
    [
      { ledger: ['closed'] },
      'The server rejected something this form does not show.',
    ],
  ])('explains the 422 %j without losing a rejection', async (errors, text) => {
    const submit = vi.fn(() => Promise.reject(failure(422, errors)));
    renderWithProviders(<ItemForm submit={submit} onSaved={vi.fn()} />);
    await type('Name', 'Ink');
    await save();
    expect(await screen.findByRole('alert')).toHaveTextContent(text);
    const name = screen.getByRole('textbox', { name: 'Name' });
    expect(name).toHaveValue('Ink');
    if ('name' in errors) {
      expect(name).toHaveFocus();
      expect(screen.getByText('This is already in use.')).toBeInTheDocument();
    }
  });

  it('keeps what was typed after a failure, and can be sent again', async () => {
    const submit = vi
      .fn<(values: Values) => Promise<string>>()
      .mockRejectedValueOnce(failure(500))
      .mockResolvedValueOnce('item-1');
    const onSaved = vi.fn();
    renderWithProviders(<ItemForm submit={submit} onSaved={onSaved} />);
    await type('Note', 'Keep me');
    await save();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong on our side',
    );
    expect(screen.getByRole('textbox', { name: 'Note' })).toHaveValue(
      'Keep me',
    );
    await save();
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith('item-1'));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('asks to check first when the server never confirmed the result', async () => {
    const submit = vi.fn(() =>
      Promise.reject(
        new ApiError({ kind: 'timeout', method: 'POST', url: '/api/items' }),
      ),
    );
    renderWithProviders(<ItemForm submit={submit} onSaved={vi.fn()} />);
    await save();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'it may or may not be saved. Check before you try again.',
    );
  });

  it('says nothing after the form is gone (e.g. signed out meanwhile)', async () => {
    let finish: (id: string) => void = () => undefined;
    const onSaved = vi.fn();
    const submit = () =>
      new Promise<string>((resolve) => {
        finish = resolve;
      });
    const { unmount } = renderWithProviders(
      <ItemForm submit={submit} onSaved={onSaved} />,
    );
    await save();
    unmount();
    finish('item-1');
    await Promise.resolve();
    expect(onSaved).not.toHaveBeenCalled();
  });
});
