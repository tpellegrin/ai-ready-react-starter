export type ZIndexes = {
  /** lowest: for backdrops or intentionally behind-base layers */
  background: number;
  /** default application layer */
  base: number;
  /** primary content layer above base */
  content: number;
  header: number;
  footer: number;
  modal: number;
  toast: number;
};

export type ColorsText = {
  primary: string;
  secondary: string;
  tertiary: string;
  /** text intended for use on dark surfaces */
  onDarkPrimary: string;
  onDarkSecondary: string;
  emphasis: string;
  accent: string;
  /**
   * Links in text, tables and headings, always underlined as well. `inherit`
   * leaves them in the color of the text around them.
   */
  link: string;
  disabled: string;
};

export type ColorsSurface = {
  /** app background / page background */
  base: string;
  /** cards, sheets, raised containers */
  raised: string;
  /** dialogs, menus, popovers */
  overlay: string;
  /** subdued blocks, inputs, muted containers */
  muted: string;
  /** Dark ground (Section tone="inverse"); on it: `text.onDarkPrimary`. */
  onDark: string;
  /** Ground in the brand's color (Section tone="accent"); on it: `action.onAccent`. */
  accent: string;
  glow: string;
  glowOnDark: string;
  transparent: string;
  divider: string;
};

export type ColorsBorder = {
  /** Hairlines that separate; too faint to identify a control. */
  default: string;
  /** Edge of form controls (≥ 3:1 against their surroundings, WCAG 1.4.11). */
  control: string;
  onDark: string;
  focus: string;
  transparent: string;
};

export type ColorsAction = {
  primary: string;
  primaryHover: string;
  primaryActive?: string;
  /** Text and icons on `primary`. */
  onPrimary: string;
  secondary: string;
  secondaryHover: string;
  secondaryActive?: string;
  tertiary: string;
  tertiaryHover: string;
  tertiaryActive?: string;
  accent: string;
  accentHover: string;
  accentActive?: string;
  /** Text and icons on `accent`. */
  onAccent: string;
  disabled: string;
};

export type ColorsIcon = {
  primary: string;
  secondary: string;
  onDark: string;
  emphasis: string;
  accent: string;
  disabled: string;
};

export type ColorsAccent = {
  primary: {
    s50: string;
    s100: string;
  };
  secondary: {
    s50: string;
    s100: string;
  };
  tertiary: {
    s25: string;
    s50: string;
    s100: string;
  };
  quaternary: {
    s50: string;
    s100: string;
  };
  quinary: {
    s50: string;
    s100: string;
  };
};

export type ColorsTransparent = {
  transparent: string;
  /** dimmed overlay for modals, drawers, etc. */
  overlay: string;
  light: {
    s50: string; // 5%
    s150: string; // 15%
    s250: string; // 25%
  };
  dark: {
    s50: string; // 5%
    s150: string; // 15%
  };
};

export type ColorsStatus = {
  success: string;
  warning: string;
  error: string;
  info: string;
  brand: string;
  neutral: string;
};

/**
 * Feedback colors with verified contrast (see docs/ui/foundation.md):
 * - `text` is for messages on base/raised surfaces (≥ 4.5:1), e.g. field errors.
 * - `surface` + `border` style alerts; their body text uses text.primary.
 * - `border` meets 3:1 against base/raised surfaces and the matching `surface`.
 */
export type ColorsFeedback = Record<
  'error' | 'success' | 'info' | 'warning',
  { surface: string; border: string; text: string }
>;

export type Colors = {
  text: ColorsText;
  surface: ColorsSurface;
  border: ColorsBorder;
  action: ColorsAction;
  icon: ColorsIcon;
  accent: ColorsAccent;
  transparent: ColorsTransparent;
  status: ColorsStatus;
  feedback: ColorsFeedback;
};

/** What a text is for. Sizes, line heights and tracking share these names. */
export type TypeRole =
  | 'caption'
  | 'body'
  | 'bodyLarge'
  | 'headingXLarge'
  | 'headingLarge'
  | 'headingMedium'
  | 'headingSmall'
  | 'headingXSmall'
  | 'accentXLarge'
  | 'accentLarge'
  | 'accentMedium'
  | 'accentSmall'
  | 'accentXSmall';

/**
 * The design contract: every value a component may use. A product changes
 * its look in `brand.ts`, on top of `base.ts`.
 */
export type Theme = {
  /** For what the browser draws itself: scrollbars, option lists, pickers. */
  colorScheme: 'light' | 'dark';
  colors: Colors;
  gradients: {
    successToError: string;
    lowToHigh: string;
    card: string;
    cardAlternate: string;
    appBackground: string;
    headerBackground: string;
  };
  shadows: {
    elevation: {
      sm: string;
      md: string;
      lg: string;
    };
    interactionStates: {
      hover: string;
      focus: string;
      active: string;
    };
  };
  fontFamilies: {
    /** Interface and running text. */
    primary: string;
    /** `heading*` typography. */
    heading: string;
    /** `accent*` typography: display text. */
    accent: string;
  };
  /** The type scale (`typography.ts`). Any CSS length, e.g. a `clamp()`. */
  fontSizes: Record<TypeRole, string>;
  lineHeights: Record<TypeRole, number>;
  letterSpacings: Record<TypeRole, string>;
  fontWeights: {
    primary: {
      regular: number;
      medium: number;
      semiBold: number;
    };
    accent: {
      regular: number;
    };
  };
  borderRadii: {
    none: string;
    xs: string;
    sm: string;
    md: string;
    lg: string;
    full: string;
    /** Buttons. */
    button: string;
    /** Inputs, selects and other form controls. */
    control: string;
  };
  spacers: {
    none: string;
    xxxs: string;
    xxs: string;
    xs: string;
    sm: string;
    md: string;
    lg: string;
    xl: string;
    xxl: string;
  };
  /** Page geometry. */
  layout: {
    /** Longest comfortable measure: text and forms. */
    textWidth: string;
    /** Tables, dashboards and multi-column sections. */
    wideWidth: string;
    /** Space between content and the edge of the screen. */
    gutter: string;
    /** Space between the sections of a long page. */
    sectionGap: string;
  };
  /** Keyboard focus indicator (WCAG 2.4.7). Use via the `focusRing` mixin. */
  focus: {
    ringWidth: string;
    ringOffset: string;
  };
  zIndexes: ZIndexes;
};
