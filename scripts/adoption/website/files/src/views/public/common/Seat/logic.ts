import { STRANDS } from '../Weave';

/**
 * Geometry of the drawn seat, in units of a drawing 1000 wide with 0,0 in
 * the middle: where strands break off around the hole somebody left.
 */
export const CELL = 80;
export const TEAR = { x: 18, y: 26, radius: 172 };
export const RIM_HOLES = 48;

type Point = readonly [x: number, y: number];

/** Uneven, but the same on every visit. */
const LENGTHS = [26, 74, 12, 48, 92, 20, 60, 34, 8, 82, 42];
const BENDS = [10, -22, 6, 26, -12, -30, 16, 4, -8, 34, -18, 22, -4];
const pick = (list: readonly number[], index: number) =>
  list[index % list.length] ?? 0;

/** Distances from the middle of the strands that run in one direction. */
const lines = (step: number, parts: readonly number[]) =>
  Array.from({ length: 13 }, (_, index) => index - 6).flatMap((k) =>
    parts.map((part) => (k + part) * step),
  );

/** Every strand that meets the tear breaks twice, once on either side. */
const breaksOf = (angle: number, distances: number[]) => {
  const along: Point = [Math.cos(angle), Math.sin(angle)];
  const beside: Point = [-along[1], along[0]];
  const middle = TEAR.x * along[0] + TEAR.y * along[1];
  const aside = TEAR.x * beside[0] + TEAR.y * beside[1];
  return distances.flatMap((distance) => {
    const half = Math.sqrt(TEAR.radius ** 2 - (distance - aside) ** 2);
    if (Number.isNaN(half)) return [];
    return [-1, 1].map((side) => {
      const at = middle + side * half;
      return {
        from: [
          along[0] * at + beside[0] * distance,
          along[1] * at + beside[1] * distance,
        ] as Point,
        inwards: [-side * along[0], -side * along[1]] as Point,
        beside,
      };
    });
  });
};

/** The loose ends as SVG paths, from the edge of the tear inwards. */
export const LOOSE_ENDS: readonly string[] = [
  ...breaksOf(Math.PI / 2, lines(CELL, STRANDS.pairs)),
  ...breaksOf(0, lines(CELL, STRANDS.pairs)),
  ...breaksOf(Math.PI / 4, lines(CELL / Math.SQRT2, [STRANDS.diagonal])),
  ...breaksOf(-Math.PI / 4, lines(CELL / Math.SQRT2, [STRANDS.diagonal])),
].map(({ from, inwards, beside }, index) => {
  const length = pick(LENGTHS, index);
  const bend = (pick(BENDS, index) * length) / 60;
  const at = (far: number, sideways: number) =>
    `${(from[0] + inwards[0] * far + beside[0] * sideways).toFixed(1)} ${(
      from[1] +
      inwards[1] * far +
      beside[1] * sideways
    ).toFixed(1)}`;
  return `M${at(-8, 0)}Q${at(length * 0.6, 0)} ${at(length, bend)}`;
});

/** Hole number `index` of the rim, counted clockwise from the top. */
export const onRim = (index: number, radius: number): Point => {
  const angle = ((index - 1) / RIM_HOLES) * 2 * Math.PI - Math.PI / 2;
  return [radius * Math.cos(angle), radius * Math.sin(angle)];
};
