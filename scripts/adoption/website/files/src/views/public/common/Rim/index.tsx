import { useId } from 'react';

import { STRANDS, WeavePattern } from '../Weave';
import { _RimEdge, _RimHole, _RimRoot, _RimStrip, _RimWood } from './styles';

const CELL = 80;
/** Where wood begins, and the line its holes are drilled on. */
const EDGE = 260;
const DRILLED = 336;
const COLUMNS = [-3.5, -2.5, -1.5, -0.5, 0.5, 1.5, 2.5, 3.5];
const WIDTH = CELL * STRANDS.width;

const Strip = ({ path, width }: { path: string; width: number }) => (
  <>
    <_RimEdge d={path} strokeWidth={width} />
    <_RimStrip d={path} strokeWidth={width - 2.6} />
  </>
);

/**
 * The edge of a seat, close up: cane that ends in a row of `holes`, or under
 * a strip pressed into a `groove`. Decorative, with the difference in words
 * below it.
 */
export const Rim = ({ kind }: { kind: 'holes' | 'groove' }) => {
  const id = useId();
  // The two strands on either side of the line between two holes.
  const [before, after] = STRANDS.pairs;
  return (
    <_RimRoot viewBox="-270 0 540 420" aria-hidden="true">
      <defs>
        <WeavePattern id={id} layers={6} size={CELL} ground="ink" />
      </defs>
      <_RimWood x="-270" width="540" height="420" />
      <rect x="-270" width="540" height={EDGE} fill={`url(#${id})`} />
      {kind === 'groove' ? (
        <Strip path={`M-270 ${EDGE + 6}H270`} width={36} />
      ) : (
        COLUMNS.map((column) => {
          const x = column * CELL;
          return (
            <g key={column}>
              {[after - 0.5, before + 0.5].map((part) => (
                <Strip
                  key={part}
                  path={`M${x + part * CELL} ${EDGE - 1}L${x + part * 26} ${DRILLED}`}
                  width={WIDTH}
                />
              ))}
              <_RimHole cx={x} cy={DRILLED} r="17" />
            </g>
          );
        })
      )}
    </_RimRoot>
  );
};
