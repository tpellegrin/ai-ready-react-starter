/** @vitest-environment jsdom */
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { base } from 'styles/themes/base';
import { extendTheme } from 'styles/themes/extendTheme';

import { Text } from './index';

describe('links in Text', () => {
  it('have the color of the text, or the brand’s for links, but not on dark ground', () => {
    const text = (
      <>
        <Text color="secondary">
          Read the <a href="#terms">terms</a>
        </Text>
        <Text color="onDarkPrimary">
          Read the <a href="#privacy">privacy notes</a>
        </Text>
      </>
    );
    // jsdom answers with the keyword instead of the inherited color.
    const colorOf = (name: string) =>
      getComputedStyle(screen.getByRole('link', { name })).color;
    const { accent } = base.colors.text;
    const probe = document.createElement('i');
    probe.style.color = accent;
    const { rerender } = render(
      <ThemeProvider theme={base}>{text}</ThemeProvider>,
    );
    expect(colorOf('terms')).toBe('inherit');

    const branded = extendTheme(base, { colors: { text: { link: accent } } });
    rerender(<ThemeProvider theme={branded}>{text}</ThemeProvider>);
    expect(colorOf('terms')).toBe(probe.style.color);
    expect(colorOf('privacy notes')).toBe('inherit');
  });
});
