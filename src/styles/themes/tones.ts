import { extendTheme } from './extendTheme';
import type { Theme } from './types';

/** Grounds other than the page's own: the brand's color, or dark. */
export type Tone = 'accent' | 'inverse';

/**
 * The theme on another ground. Everything is drawn in the one ink that is
 * readable there (text, lines, icons, controls, messages), so each component
 * works on it without knowing. A brand decides with two pairs of tokens:
 * `surface.accent` + `action.onAccent`, `surface.onDark` + `text.onDarkPrimary`.
 */
export const toneOf = (theme: Theme, tone: Tone): Theme => {
  const { action, surface, text } = theme.colors;
  const [ground, ink] =
    tone === 'accent'
      ? [surface.accent, action.onAccent]
      : [surface.onDark, text.onDarkPrimary];
  const tint = `color-mix(in srgb, ${ink} 16%, ${ground})`;
  const message = { surface: ground, border: ink, text: ink };
  return extendTheme(theme, {
    colorScheme: tone === 'inverse' ? 'dark' : theme.colorScheme,
    colors: {
      text: {
        primary: ink,
        secondary: ink,
        tertiary: ink,
        emphasis: ink,
        accent: ink,
        link: ink,
      },
      surface: { base: ground, raised: ground, overlay: ground, muted: tint },
      border: { default: ink, control: ink, focus: ink },
      action: {
        primary: ink,
        primaryHover: ink,
        onPrimary: ground,
        secondary: ground,
        secondaryHover: tint,
        tertiaryHover: tint,
        accent: ink,
        accentHover: ink,
        onAccent: ground,
        disabled: tint,
      },
      icon: { primary: ink, secondary: ink, emphasis: ink, accent: ink },
      feedback: {
        error: message,
        success: message,
        info: message,
        warning: message,
      },
    },
  });
};
