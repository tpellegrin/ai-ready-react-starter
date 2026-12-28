import { useId } from 'react';

import { gapOf, outlineOf, strandsOf, type Layers } from './logic';
import {
  _WeaveEdge,
  _WeaveGap,
  _WeaveRoot,
  _WeaveShine,
  _WeaveStrand,
} from './styles';

export { STRANDS, type Layers } from './logic';

type PatternProps = {
  id: string;
  layers: Layers;
  /** Distance between two holes of the frame, in the units of the drawing. */
  size: number;
  /** What is seen between the strands. */
  ground?: 'page' | 'ink' | undefined;
};

/**
 * The cane pattern after a number of layers, as an SVG paint, with a hole of
 * the finished seat at 0,0. The strands go over and under each other as they
 * do on a chair (logic.ts).
 */
export const WeavePattern = ({
  id,
  layers,
  size,
  ground = 'page',
}: PatternProps) => (
  <pattern
    id={id}
    x={-size / 2}
    y={-size / 2}
    width={size}
    height={size}
    patternUnits="userSpaceOnUse"
    viewBox="-50 -50 100 100"
  >
    {strandsOf(layers).map((band) => (
      <g key={`${band.runs} ${band.at} ${band.from}`}>
        <_WeaveGap d={gapOf(band)} $ground={ground} />
        <_WeaveEdge d={outlineOf(band)} />
        <_WeaveStrand d={outlineOf(band, 7)} />
        <_WeaveShine d={outlineOf(band, 2)} />
      </g>
    ))}
  </pattern>
);

/**
 * One long piece of cane that gains a layer with every part of its height.
 * One drawing, so the strands run on whatever the height. Decorative.
 */
export const WeaveBand = ({ parts }: { parts: readonly Layers[] }) => {
  const id = useId();
  const share = 100 / parts.length;
  return (
    <_WeaveRoot aria-hidden="true">
      <defs>
        {parts.map((layers) => (
          <WeavePattern
            key={layers}
            id={`${id}-${layers}`}
            layers={layers}
            size={96}
          />
        ))}
      </defs>
      {parts.map((layers, index) => (
        <rect
          key={layers}
          y={`${index * share}%`}
          width="100%"
          height={`${share}%`}
          fill={`url(#${id}-${layers})`}
        />
      ))}
    </_WeaveRoot>
  );
};
