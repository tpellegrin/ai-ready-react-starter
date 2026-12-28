import type { Invoice } from '../model';

import { customers } from './customers';

/** The day it is for the pretend server. */
export const TODAY = '2026-04-15';

type Entry = [
  customer: keyof typeof customers,
  subject: string,
  euros: number,
  issuedOn: string,
  daysToPay: number,
  status: 'draft' | 'sent' | 'paid',
];

/** A small firm's first months of the year, in the order of issue. */
const LEDGER: readonly Entry[] = [
  ['olivar', 'Site visit, December', 320, '2026-01-05', 30, 'draft'],
  ['nordlys', 'Concept study, library', 6400, '2026-01-08', 30, 'paid'],
  ['fjord', 'Warehouse survey', 1850, '2026-01-12', 14, 'paid'],
  ['casaVerde', 'Waiting room, design', 4275.5, '2026-01-15', 30, 'paid'],
  ['lune', 'Lighting plan', 980, '2026-01-20', 14, 'paid'],
  ['brightwater', 'Lobby, phase 1', 12_600, '2026-01-22', 30, 'sent'],
  ['hansen', 'Office move, drawings', 2340, '2026-01-29', 30, 'paid'],
  ['nordlys', 'Model making, library', 1980, '2026-02-03', 14, 'paid'],
  ['olivar', 'Tasting room, design', 5200, '2026-02-05', 30, 'paid'],
  ['kanal', 'Acoustic report', 760, '2026-02-10', 14, 'sent'],
  ['casaVerde', 'Waiting room, on site', 3150, '2026-02-13', 30, 'paid'],
  ['fjord', 'Loading dock, permits', 2890, '2026-02-18', 30, 'paid'],
  ['lune', 'Shop window, spring', 640, '2026-02-24', 14, 'paid'],
  ['nordlys', 'Tender documents', 8750, '2026-02-26', 30, 'paid'],
  ['hansen', 'Canteen, concept', 3420, '2026-03-03', 30, 'sent'],
  ['brightwater', 'Lobby, phase 2', 9800, '2026-03-06', 45, 'sent'],
  ['olivar', 'Tasting room, on site', 2760, '2026-03-11', 30, 'paid'],
  ['casaVerde', 'Signage', 1125, '2026-03-16', 14, 'paid'],
  ['fjord', 'Loading dock, on site', 4480, '2026-03-20', 30, 'sent'],
  ['lune', 'Fitting room, drawings', 1340, '2026-03-27', 30, 'sent'],
  ['nordlys', 'Interior, reading hall', 11_200, '2026-04-02', 30, 'sent'],
  ['hansen', 'Canteen, drawings', 2950, '2026-04-09', 30, 'draft'],
  ['brightwater', 'Restaurant, concept', 5600, '2026-04-14', 30, 'draft'],
];

const addDays = (date: string, days: number) =>
  new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);

/** Statuses as the server reports them: sent and past due is overdue. */
export const withDueStatus = <T extends { status: string; dueOn: string }>(
  invoice: T,
) => ({
  ...invoice,
  status: (invoice.status === 'sent' && invoice.dueOn < TODAY
    ? 'overdue'
    : invoice.status) as Invoice['status'],
});

export const invoiceFixtures: readonly Invoice[] = LEDGER.map(
  ([customer, subject, euros, issuedOn, daysToPay, status], index) =>
    withDueStatus({
      id: `inv-${101 + index}`,
      number: `INV-2026-${101 + index}`,
      customer: customers[customer],
      subject,
      status,
      amountCents: Math.round(euros * 100),
      issuedOn,
      dueOn: addDays(issuedOn, daysToPay),
      updatedAt: `${issuedOn}T09:30:00.000Z`,
    }),
);
