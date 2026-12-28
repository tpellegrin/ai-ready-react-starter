import { useId } from 'react';

import { STRANDS, WeavePattern } from '../Weave';
import { CELL, LOOSE_ENDS, onRim, RIM_HOLES, TEAR } from './logic';
import {
  _SeatDisc,
  _SeatHole,
  _SeatLoose,
  _SeatNumber,
  _SeatRoot,
} from './styles';

const HOLES = Array.from({ length: RIM_HOLES }, (_, index) => index + 1);
const WIDTH = CELL * STRANDS.width;

type Props = {
  /** `torn`: sat through. `counted`: whole, with the holes of its rim numbered. */
  state: 'torn' | 'counted';
};

/**
 * A round cane seat from above. Decorative: what it shows is said in the
 * text beside it.
 */
export const Seat = ({ state }: Props) => {
  const id = useId();
  const isTorn = state === 'torn';
  return (
    <_SeatRoot viewBox="-500 -500 1000 1000" aria-hidden="true">
      <defs>
        <WeavePattern id={id} layers={6} size={CELL} ground="ink" />
      </defs>
      <_SeatDisc r="495" />
      <circle r="404" fill={`url(#${id})`} />
      {isTorn ? (
        <>
          <_SeatDisc cx={TEAR.x} cy={TEAR.y} r={TEAR.radius} />
          {LOOSE_ENDS.map((path) => (
            <g key={path}>
              <_SeatLoose d={path} $part="gap" strokeWidth={WIDTH + 5} />
              <_SeatLoose d={path} $part="edge" strokeWidth={WIDTH} />
              <_SeatLoose d={path} $part="strand" strokeWidth={WIDTH - 2.6} />
              <_SeatLoose d={path} $part="shine" strokeWidth={3.2} />
            </g>
          ))}
        </>
      ) : null}
      {HOLES.map((hole) => {
        const [cx, cy] = onRim(hole, 449);
        const isNumbered = !isTorn && (hole % 10 === 0 || hole === 1);
        return isNumbered ? (
          <_SeatNumber
            key={hole}
            x={cx}
            y={cy}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={46}
          >
            {hole}
          </_SeatNumber>
        ) : (
          <_SeatHole key={hole} cx={cx} cy={cy} r="10" />
        );
      })}
    </_SeatRoot>
  );
};
