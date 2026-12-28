import { MAIL, PRICES } from '../common/prices';

export const KINDS = ['holes', 'groove', 'unsure'] as const;
export type Kind = (typeof KINDS)[number];

/** Seats of chairs, stools and benches; anything else deserves a letter. */
export const HOLES = { least: 20, most: 300 } as const;

export const isPlausible = (holes: number): boolean =>
  Number.isInteger(holes) && holes >= HOLES.least && holes <= HOLES.most;

/** In reais; null while there is too little to go by. */
export const estimateOf = (kind: Kind, holes: number | null): number | null => {
  if (kind === 'groove') return PRICES.groove;
  if (kind === 'holes' && holes !== null && isPlausible(holes)) {
    return PRICES.holes * holes;
  }
  return null;
};

/** Opens the visitor's own mail program with everything filled in. */
export const mailTo = (subject: string, lines: readonly string[]): string =>
  `mailto:${MAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\r\n'))}`;
