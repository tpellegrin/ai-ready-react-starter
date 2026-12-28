/** @vitest-environment jsdom */
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { server } from 'mocks/node';
import { renderWithProviders } from 'test/utils';

import { OrderForm } from './index';

const customer = () => screen.getByRole('combobox', { name: 'Customer' });
const fillIn = async () => {
  const user = userEvent.setup();
  renderWithProviders(<OrderForm />);
  await user.type(customer(), 'aurora');
  await user.click(await screen.findByRole('option', { name: /Aurora/ }));
  await user.type(screen.getByRole('textbox', { name: 'Note' }), 'Today');
  await user.click(screen.getByRole('button', { name: 'Create order' }));
};

describe('OrderForm', () => {
  it('sends the order, says so and is empty for the next one', async () => {
    const sent: unknown[] = [];
    server.use(
      http.post('*/orders', async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json(
          { id: 'o-1', number: '2026-0001' },
          { status: 201 },
        );
      }),
    );
    await fillIn();
    expect(await screen.findByText('Order created')).toBeVisible();
    expect(customer()).toHaveValue('');
    expect(customer()).toHaveFocus();
    expect(sent).toEqual([{ customerId: 'c-1', note: 'Today' }]);
  });

  it('explains at the field why the server refuses a customer', async () => {
    server.use(
      http.post('*/orders', () =>
        HttpResponse.json(
          { errors: { customerId: ['onHold'] } },
          { status: 422 },
        ),
      ),
    );
    await fillIn();
    expect(
      await screen.findByText(/may not order at the moment/),
    ).toBeVisible();
    expect(customer()).toHaveFocus();
    expect(screen.getByRole('textbox', { name: 'Note' })).toHaveValue('Today');
  });
});
