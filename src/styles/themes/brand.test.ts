import { base } from './base';
import { brand } from './brand';
import { extendTheme } from './extendTheme';
import { toneOf } from './tones';
import type { Theme } from './types';

type Rgba = [red: number, green: number, blue: number, alpha: number];

const parse = (color: string): Rgba => {
  const hex = /^#([\da-f]{6})([\da-f]{2})?$/i.exec(color);
  if (!hex) throw new Error(`Write colors as #RRGGBB or #RRGGBBAA: ${color}`);
  const [, rgb = '', alpha = 'ff'] = hex;
  const channel = (at: number) => parseInt(rgb.slice(at, at + 2), 16);
  return [channel(0), channel(2), channel(4), parseInt(alpha, 16) / 255];
};
/** A translucent color as it looks on what is behind it. */
const over = (color: string, behind: string): Rgba => {
  const [r, g, b, alpha] = parse(color);
  const [br, bg, bb] = parse(behind);
  const mix = (top: number, bottom: number) =>
    top * alpha + bottom * (1 - alpha);
  return [mix(r, br), mix(g, bg), mix(b, bb), 1];
};
const luminance = ([r, g, b]: Rgba) => {
  const linear = (value: number) => {
    const share = value / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
};
/** WCAG contrast ratio of a color on an opaque background. */
const contrast = (color: string, background: string) => {
  const [light = 0, dark = 0] = [
    luminance(over(color, background)),
    luminance(parse(background)),
  ].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
};

/** What the components put on what, and the least contrast it needs. */
const problemsOf = ({ colors }: Theme) => {
  const { text, surface, action, border, feedback } = colors;
  const pages = {
    'surface.base': surface.base,
    'surface.raised': surface.raised,
  };
  const link = text.link === 'inherit' ? text.primary : text.link;
  const pairs: [name: string, color: string, on: string, least: number][] = [];
  for (const [name, on] of Object.entries(pages)) {
    pairs.push(
      [`text.primary on ${name}`, text.primary, on, 4.5],
      [`text.secondary on ${name}`, text.secondary, on, 4.5],
      [`text.tertiary on ${name}`, text.tertiary, on, 4.5],
      [`text.link on ${name}`, link, on, 4.5],
      [`border.control on ${name}`, border.control, on, 3],
      [`border.focus on ${name}`, border.focus, on, 3],
    );
    for (const [tone, tokens] of Object.entries(feedback)) {
      pairs.push(
        [`feedback.${tone}.text on ${name}`, tokens.text, on, 4.5],
        [`feedback.${tone}.border on ${name}`, tokens.border, on, 3],
      );
    }
  }
  for (const [tone, tokens] of Object.entries(feedback)) {
    pairs.push(
      [
        `text.primary on feedback.${tone}.surface`,
        text.primary,
        tokens.surface,
        4.5,
      ],
      [`text.link on feedback.${tone}.surface`, link, tokens.surface, 4.5],
      [
        `feedback.${tone}.border on its surface`,
        tokens.border,
        tokens.surface,
        3,
      ],
    );
  }
  pairs.push(
    [
      'action.onPrimary on action.primary',
      action.onPrimary,
      action.primary,
      4.5,
    ],
    ['action.onAccent on action.accent', action.onAccent, action.accent, 4.5],
    ['text.primary on action.secondary', text.primary, action.secondary, 4.5],
    ['text.tertiary on action.secondary', text.tertiary, action.secondary, 4.5],
    ['border.control on action.secondary', border.control, action.secondary, 3],
  );
  // Quieter bands of a page; in a tone it is mixed in the browser.
  if (surface.muted.startsWith('#')) {
    pairs.push(
      ['text.primary on surface.muted', text.primary, surface.muted, 4.5],
      ['text.secondary on surface.muted', text.secondary, surface.muted, 4.5],
      ['text.link on surface.muted', link, surface.muted, 4.5],
      ['border.focus on surface.muted', border.focus, surface.muted, 3],
    );
  }
  return pairs
    .map(([name, color, on, least]) => ({
      name,
      ratio: contrast(color, on),
      least,
    }))
    .filter(({ ratio, least }) => ratio < least)
    .map(
      ({ name, ratio, least }) =>
        `${name}: ${ratio.toFixed(2)}, needs ${least}:1`,
    );
};

describe('the brand', () => {
  it('keeps text, controls and focus readable (WCAG AA)', () => {
    expect(problemsOf(brand)).toEqual([]);
  });

  it.each(['accent', 'inverse'] as const)(
    'does so on the %s ground of a Section',
    (tone) => {
      expect(problemsOf(toneOf(brand, tone))).toEqual([]);
    },
  );

  it('would be reported if it did not', () => {
    const faint = extendTheme(base, {
      colors: {
        text: { secondary: '#BBBBBB' },
        action: { primary: '#FFD84D' },
      },
    });
    expect(problemsOf(faint)).toEqual([
      expect.stringMatching(/^text\.secondary on surface\.base: 1\.\d+, needs/),
      expect.stringMatching(/^text\.secondary on surface\.raised: 1\.\d+/),
      expect.stringMatching(/^action\.onPrimary on action\.primary: 1\.\d+/),
      expect.stringMatching(/^text\.secondary on surface\.muted: 1\.\d+/),
    ]);

    const pale = extendTheme(base, {
      colors: { surface: { accent: '#F7B9C4' } },
    });
    expect(problemsOf(toneOf(pale, 'accent'))).toContainEqual(
      expect.stringMatching(/^text\.primary on surface\.base: 1\.\d+/),
    );
  });
});

describe('extendTheme', () => {
  it('changes what is listed, at any depth, and nothing else', () => {
    const changed = extendTheme(base, {
      colorScheme: 'dark',
      colors: { action: { primary: '#0B3B36' } },
      borderRadii: { button: '6px' },
    });
    expect(changed).toEqual({
      ...base,
      colorScheme: 'dark',
      colors: {
        ...base.colors,
        action: { ...base.colors.action, primary: '#0B3B36' },
      },
      borderRadii: { ...base.borderRadii, button: '6px' },
    });
    expect(base.borderRadii.button).toBe('999px');
  });
});
