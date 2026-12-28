import { delay, http, HttpResponse } from 'msw';

import { appConfig } from 'config';

import type { Customer } from '../model';

const KINDS = ['Bakery', 'Bookshop', 'Clinic', 'Garage', 'Print Shop'];
const CITIES = ['Ghent', 'Graz', 'Leiden', 'Nantes', 'Tartu', 'Vigo'];

/** Made up, and too many to load at once. */
const customers: Customer[] = [
  { id: 'c-1', name: 'Aurora Bakery', city: 'Ghent' },
  { id: 'c-2', name: 'Harbour Print Shop', city: 'Vigo' },
  ...Array.from({ length: 4000 }, (_, index) => ({
    id: `c-${index + 3}`,
    name: `${KINDS[index % KINDS.length] ?? ''} ${index + 1}`,
    city: CITIES[index % CITIES.length] ?? '',
  })),
];
/** The server's own rule. */
const ON_HOLD = 'c-2';

let orders = 0;

/** The orders API as this product uses it, for development and tests. */
export const orderHandlers = [
  http.get(`${appConfig.apiBaseUrl}/customers`, async ({ request }) => {
    await delay();
    const query = new URL(request.url).searchParams;
    const term = (query.get('q') ?? '').toLowerCase();
    const found = customers.filter(({ name, city }) =>
      `${name} ${city}`.toLowerCase().includes(term),
    );
    return HttpResponse.json({
      items: found.slice(0, Number(query.get('limit') ?? 20)),
      total: found.length,
    });
  }),
  http.post(`${appConfig.apiBaseUrl}/orders`, async ({ request }) => {
    await delay();
    const { customerId } = (await request.json()) as { customerId?: string };
    if (!customers.some(({ id }) => id === customerId)) {
      return HttpResponse.json(
        { errors: { customerId: ['required'] } },
        { status: 422 },
      );
    }
    if (customerId === ON_HOLD) {
      return HttpResponse.json(
        { errors: { customerId: ['onHold'] } },
        { status: 422 },
      );
    }
    orders += 1;
    return HttpResponse.json(
      { id: `o-${orders}`, number: `2026-${String(orders).padStart(4, '0')}` },
      { status: 201 },
    );
  }),
];
