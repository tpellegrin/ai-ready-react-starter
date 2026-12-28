import { gapOf, outlineOf, strandsOf } from './logic';

describe('the drawn weave', () => {
  it('gains the strands of one direction with every layer', () => {
    const directions = ([1, 2, 3, 4, 5, 6] as const).map((layers) => [
      ...new Set(strandsOf(layers).map(({ runs, at }) => `${runs} ${at}`)),
    ]);
    expect(directions[0]).toEqual(['down 35']);
    expect(directions.map((strands) => strands.length)).toEqual([
      1, 2, 3, 4, 6, 8,
    ]);
  });

  it('weaves the fourth layer over the third and under the first', () => {
    // Later strands lie on top; the last one at a crossing is seen.
    const seen = (x: number, y: number) =>
      strandsOf(4).findLast(({ runs, at, from, to }) => {
        const [along, across] = runs === 'down' ? [y, x] : [x, y];
        return Math.abs(across - at) < 8 && along > from && along < to;
      });
    expect(seen(-35, -35)).toMatchObject({ runs: 'across' });
    expect(seen(35, -35)).toMatchObject({ runs: 'down' });
  });

  it('ends diagonals upright and leaves no gap at the end of a strand', () => {
    const band = { runs: 'falling', at: 0, from: 0, to: 10 } as const;
    expect(outlineOf(band, 0)).toBe('M0 0L10 10V10L0 0Z');
    expect(gapOf({ runs: 'down', at: 0, from: 0, to: 10 })).toBe(
      'M-11 1H11V9H-11Z',
    );
  });
});
