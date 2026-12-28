/**
 * The geometry of a cane seat, in cells of 100 × 100 with a hole of the
 * finished seat in the middle. Two strands leave each hole of the frame in
 * every direction and lie `APART` from the line between their holes;
 * diagonals run halfway between the pairs.
 */
const APART = 15;
const HALF_WIDTH = 8.5;
const PAIR = 50 - APART;

/** Where strands run, as parts of a cell: x or y, and x ± y of diagonals. */
export const STRANDS = {
  pairs: [-PAIR / 100, PAIR / 100],
  diagonal: 0.5,
  width: (2 * HALF_WIDTH) / 100,
} as const;

/** A straight piece of strand: along x or y, or on a diagonal. */
export type Band = {
  runs: 'down' | 'across' | 'rising' | 'falling';
  /** x of a `down` strand, y of an `across` one, x ± y of a diagonal. */
  at: number;
  from: number;
  to: number;
};

/** How many of the six layers are on the frame. */
export type Layers = 1 | 2 | 3 | 4 | 5 | 6;

/** Outline of a band. Diagonals end upright, where they meet a pair. */
export const outlineOf = (
  { runs, at, from, to }: Band,
  halfWidth = HALF_WIDTH,
): string => {
  if (runs === 'down') {
    return `M${at - halfWidth} ${from}H${at + halfWidth}V${to}H${at - halfWidth}Z`;
  }
  if (runs === 'across') {
    return `M${from} ${at - halfWidth}V${at + halfWidth}H${to}V${at - halfWidth}Z`;
  }
  const reach = halfWidth * Math.SQRT2;
  const y = (x: number) => (runs === 'rising' ? at - x : x - at);
  return `M${from} ${y(from) - reach}L${to} ${y(to) - reach}V${y(to) + reach}L${from} ${y(from) + reach}Z`;
};

const whole = (runs: Band['runs'], at: number): Band => ({
  runs,
  at,
  from: -80,
  to: 80,
});
/** Where a strand comes back up over one it lies under elsewhere. */
const over = (runs: Band['runs'], at: number, middle: number): Band => ({
  runs,
  at,
  from: middle - 13,
  to: middle + 13,
});

/**
 * The strands of one cell, lowest first. Layers one to three just lie on
 * each other; the fourth is woven, over the third and under the first. The
 * fifth passes under the uprights and over the level strands, the sixth the
 * other way round.
 */
export const strandsOf = (layers: Layers): Band[] => {
  const all: [layer: Layers, band: Band][] = [
    [6, whole('falling', 50)],
    [6, whole('falling', -50)],
    [2, whole('across', PAIR)],
    [4, whole('across', -PAIR)],
    [5, whole('rising', 50)],
    [5, whole('rising', -50)],
    [1, whole('down', PAIR)],
    [3, whole('down', -PAIR)],
    [2, over('across', PAIR, PAIR)],
    [4, over('across', -PAIR, -PAIR)],
    [6, { runs: 'falling', at: 50, from: PAIR - 11, to: 50 + APART + 11 }],
    [6, { runs: 'falling', at: -50, from: -50 - APART - 11, to: 11 - PAIR }],
  ];
  return all.filter(([layer]) => layer <= layers).map(([, band]) => band);
};

/** The gap a strand leaves to those below it; none at its ends. */
export const gapOf = (band: Band): string =>
  outlineOf(
    { ...band, from: band.from + 1, to: band.to - 1 },
    HALF_WIDTH + 2.5,
  );
