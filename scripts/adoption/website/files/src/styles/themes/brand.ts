import { base } from './base';
import { extendTheme } from './extendTheme';

const VERDE = '#0B3D2E';
const VERDE_CLARO = '#165A44';
const ROSA = '#F7B9C4';
const ROSA_CLARO = '#FDEFF1';
const CARMIM = '#A3123B';
const WHITE = '#FFFFFF';

const besley = "Besley, 'Besley Fallback', Georgia, serif";

/**
 * Trama: two inks, green and pink, like a poster from one press. Green
 * draws and speaks, pink is the ground, straw belongs to the cane alone;
 * a deeper pink says that something is wrong.
 * One typeface, a sturdy Clarendon, from the headline to the fields.
 * Corners are square, like joinery. `brand.test.ts` checks the contrast.
 */
export const brand = extendTheme(base, {
  colors: {
    text: {
      primary: VERDE,
      secondary: '#35574B',
      tertiary: '#48685D',
      onDarkPrimary: WHITE,
      onDarkSecondary: ROSA,
      emphasis: VERDE,
      accent: VERDE,
    },
    surface: {
      base: WHITE,
      raised: WHITE,
      overlay: WHITE,
      muted: ROSA_CLARO,
      onDark: VERDE,
      accent: ROSA,
      divider: '#0B3D2E33',
    },
    border: {
      default: '#0B3D2E33',
      control: VERDE,
      onDark: '#FFFFFF66',
      focus: VERDE,
    },
    action: {
      primary: VERDE,
      primaryHover: VERDE_CLARO,
      onPrimary: WHITE,
      secondary: WHITE,
      secondaryHover: ROSA_CLARO,
      tertiaryHover: ROSA_CLARO,
      accent: ROSA,
      accentHover: ROSA,
      onAccent: VERDE,
      disabled: '#E4EAE7',
    },
    icon: { primary: VERDE, secondary: VERDE, emphasis: VERDE, accent: VERDE },
    feedback: {
      error: { surface: ROSA_CLARO, border: CARMIM, text: CARMIM },
      success: { surface: WHITE, border: VERDE, text: VERDE },
      info: { surface: WHITE, border: VERDE, text: VERDE },
      warning: { surface: ROSA_CLARO, border: CARMIM, text: VERDE },
    },
    accent: {
      /** Cane: the strand, and the shade along its edge. */
      tertiary: { s25: '#F6E3B8', s50: '#E8C887', s100: '#A87B34' },
    },
  },
  shadows: {
    interactionStates: {
      hover: '0 0 0 0.125rem currentcolor',
      active: 'none',
    },
  },
  fontFamilies: { primary: besley, heading: besley, accent: besley },
  fontWeights: {
    primary: { regular: 400, medium: 700, semiBold: 700 },
    accent: { regular: 800 },
  },
  fontSizes: {
    caption: '0.9375rem',
    body: '1.0625rem',
    bodyLarge: 'clamp(1.1875rem, 1.05rem + 0.6vw, 1.5rem)',
    headingXLarge: 'clamp(2.25rem, 1.6rem + 2.8vw, 4rem)',
    headingLarge: 'clamp(2rem, 1.5rem + 2.1vw, 3.25rem)',
    headingMedium: '1.625rem',
    headingSmall: '1.375rem',
    headingXSmall: '1.1875rem',
    accentXLarge: 'clamp(3.375rem, 1rem + 10.4vw, 10rem)',
    accentLarge: 'clamp(2.5rem, 1.25rem + 5.4vw, 5.75rem)',
  },
  lineHeights: {
    caption: 1.45,
    body: 1.55,
    bodyLarge: 1.45,
    headingXLarge: 1.05,
    headingLarge: 1.08,
    accentXLarge: 0.9,
    accentLarge: 1.05,
  },
  letterSpacings: {
    headingXLarge: '-0.02em',
    headingLarge: '-0.018em',
    accentXLarge: '-0.035em',
    accentLarge: '-0.028em',
  },
  borderRadii: {
    xs: '0px',
    sm: '0px',
    md: '0px',
    lg: '0px',
    button: '0px',
    control: '0px',
  },
  layout: {
    textWidth: '40rem',
    wideWidth: '80rem',
    gutter: 'clamp(1.25rem, 5vw, 4rem)',
    sectionGap: 'clamp(3.5rem, 9vw, 8rem)',
  },
});
