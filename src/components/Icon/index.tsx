import { _IconRoot } from './styles';

/** Strokes on a 24 × 24 grid. Add the ones your product needs. */
const PATHS = {
  arrowDown: 'M12 5v14M6 13l6 6 6-6',
  arrowLeft: 'M19 12H5M11 6l-6 6 6 6',
  arrowRight: 'M5 12h14M13 6l6 6-6 6',
  arrowUp: 'M12 19V5M6 11l6-6 6 6',
  check: 'M5 12.5 9.5 17 19 7.5',
  chevronDown: 'M6 9l6 6 6-6',
  close: 'M6 6l12 12M18 6 6 18',
  external: 'M14 5h5v5M19 5l-9 9M10 6H5v13h13v-5',
  file: 'M6 3h8l5 5v13H6zM14 3v5h5',
  menu: 'M4 7h16M4 12h16M4 17h16',
  plus: 'M12 5v14M5 12h14',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l4.5 4.5',
  sort: 'M8 10l4-4 4 4M8 14l4 4 4-4',
  upload: 'M12 16V5M7 10l5-5 5 5M5 19h14',
} as const;

export type IconName = keyof typeof PATHS;

type Props = { name: IconName };

/**
 * Decorative icon in the size and color of the text around it. Always
 * hidden from assistive technology: put it next to a text, or in a control
 * that has a name (`aria-label`).
 */
export const Icon = ({ name }: Props) => (
  <_IconRoot viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d={PATHS[name]} />
  </_IconRoot>
);

export const ICON_NAMES = Object.keys(PATHS) as IconName[];
