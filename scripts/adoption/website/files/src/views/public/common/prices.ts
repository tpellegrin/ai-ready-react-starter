import { formatCurrency, type Locale } from 'i18n';

/** What the workshop asks, in reais. One place: the pages only show it. */
export const PRICES = {
  /** Woven by hand: per hole of the frame. */
  holes: 4.5,
  /** A new sheet pressed into the groove: per seat. */
  groove: 260,
} as const;

/** Where people write to. `.example` is reserved: nobody gets this mail. */
export const MAIL = 'oficina@trama.example';

/** R$ 260, but R$ 4,50. The currency stays, whatever the language. */
export const formatPrice = (amount: number, locale: Locale): string =>
  formatCurrency(amount, {
    locale,
    currency: 'BRL',
    maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  });
