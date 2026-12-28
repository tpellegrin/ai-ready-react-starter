import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { ThemeProvider } from 'styled-components';

import { OFFERED_LOCALES } from 'i18n/languages';
import { brand } from 'styles/themes/brand';
import { extendTheme } from 'styles/themes/extendTheme';

import { LanguageSelector } from './index';

const meta = {
  title: 'Components/LanguageSelector',
  component: LanguageSelector,
} satisfies Meta<typeof LanguageSelector>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Width of a text in the font of an element. */
const widthOf = (text: string, element: HTMLElement) => {
  const probe = document.createElement('span');
  probe.textContent = text;
  probe.style.font = getComputedStyle(element).font;
  probe.style.position = 'absolute';
  element.ownerDocument.body.append(probe);
  const { width } = probe.getBoundingClientRect();
  probe.remove();
  return width;
};

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    // A product with one language has no selector.
    if (OFFERED_LOCALES.length < 2) return;
    const last = OFFERED_LOCALES.at(-1) ?? 'en-US';
    const select = canvas.getByRole('combobox', { name: 'Language selector' });
    await userEvent.selectOptions(select, last);
    await expect(select).toHaveValue(last);
  },
};

const largeText = extendTheme(brand, { fontSizes: { body: '1.5rem' } });

/** No language's name is cut off, whatever the brand's type. */
export const LargeText: Story = {
  decorators: [
    (Story) => (
      <ThemeProvider theme={largeText}>
        <Story />
      </ThemeProvider>
    ),
  ],
  play: async ({ canvas }) => {
    if (OFFERED_LOCALES.length < 2) return;
    const select = canvas.getByRole('combobox');
    const names = [...select.querySelectorAll('option')].map(
      (option) => option.textContent ?? '',
    );
    const longest = Math.max(...names.map((name) => widthOf(name, select)));
    const { paddingLeft, paddingRight } = getComputedStyle(select);
    const room =
      select.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight);
    await expect(room).toBeGreaterThanOrEqual(Math.floor(longest));
  },
};
