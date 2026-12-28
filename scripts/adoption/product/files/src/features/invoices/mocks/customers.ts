import type { Customer } from '../model';

const customer = (id: string, name: string, city: string): Customer => ({
  id: `cus-${id}`,
  name,
  city,
});

/** The customers with invoices. All made up. */
export const customers = {
  nordlys: customer('nordlys', 'Nordlys Architects', 'Oslo'),
  fjord: customer('fjord', 'Fjord Supply', 'Bergen'),
  casaVerde: customer('casa-verde', 'Casa Verde Clinic', 'Lisbon'),
  lune: customer('lune', 'Atelier Lune', 'Lyon'),
  brightwater: customer('brightwater', 'Brightwater Hotel', 'Cork'),
  hansen: customer('hansen', 'Hansen & Söhne Logistik', 'Hamburg'),
  olivar: customer('olivar', 'Olivar del Sur', 'Seville'),
  kanal: customer('kanal', 'Kanal 8 Studio', 'Berlin'),
};

const TRADES = [
  'Bakery',
  'Bookshop',
  'Dental Practice',
  'Bicycle Workshop',
  'Garden Centre',
  'Print Shop',
];
const CITIES = [
  'Aarhus',
  'Bologna',
  'Coimbra',
  'Dresden',
  'Ghent',
  'Graz',
  'Leiden',
  'Nantes',
  'Tartu',
  'Vigo',
];

/** Thousands, so that nobody loads them all: chains with many branches. */
export const customerDirectory: readonly Customer[] = [
  ...Object.values(customers),
  ...Array.from({ length: 2400 }, (_, index) => {
    const trade = TRADES[index % TRADES.length] ?? '';
    const city = CITIES[Math.floor(index / 6) % CITIES.length] ?? '';
    const branch = Math.floor(index / 60) + 1;
    return customer(`${1000 + index}`, `${trade} ${city} ${branch}`, city);
  }),
];

/** The server's own rule: nothing new for customers finance put on hold. */
export const isOnHold = (id: string) => id === customers.kanal.id;
