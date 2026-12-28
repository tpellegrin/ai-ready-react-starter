import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn } from 'storybook/test';
import { ThemeProvider } from 'styled-components';

import { brand } from 'styles/themes/brand';
import { extendTheme } from 'styles/themes/extendTheme';

import { RadioGroup } from './index';

type Size = 'small' | 'medium' | 'large';

const options = [
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium', description: 'Recommended.' },
  { value: 'large', label: 'Large' },
] as const;

const ControlledRadioGroup = ({
  onChange,
  error,
}: {
  onChange: (value: Size) => void;
  error?: string | undefined;
}) => {
  const [value, setValue] = useState<Size | undefined>('medium');
  return (
    <RadioGroup<Size>
      legend="Size"
      name="size"
      options={options}
      value={value}
      error={error}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
    />
  );
};

const meta = {
  title: 'Components/Form/RadioGroup',
  component: ControlledRadioGroup,
  args: { onChange: fn() },
} satisfies Meta<typeof ControlledRadioGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const group = canvas.getByRole('radiogroup', { name: 'Size' });
    await expect(group).toBeInTheDocument();
    await userEvent.click(canvas.getByRole('radio', { name: 'Medium' }));
    // Arrow keys move the selection inside the group (native behaviour).
    await userEvent.keyboard('{ArrowDown}');
    await expect(canvas.getByRole('radio', { name: 'Large' })).toBeChecked();
    await expect(args.onChange).toHaveBeenLastCalledWith('large');
  },
};

/** Easy to see, in the brand's colors, in every browser. */
export const Appearance: Story = {
  play: async ({ canvas }) => {
    const { action, border } = brand.colors;
    await expect(canvas.getByRole('radio', { name: 'Medium' })).toHaveStyle({
      appearance: 'none',
      backgroundColor: action.primary,
    });
    await expect(canvas.getByRole('radio', { name: 'Large' })).toHaveStyle({
      appearance: 'none',
      borderColor: border.control,
    });
  },
};

export const WithError: Story = {
  args: { error: 'Choose a size.' },
};

const largeText = extendTheme(brand, {
  fontSizes: { body: '1.5rem' },
  lineHeights: { body: 1.8 },
});

/** The buttons stay in the middle of the first line, whatever the brand's type. */
export const LargeText: Story = {
  decorators: [
    (Story) => (
      <ThemeProvider theme={largeText}>
        <Story />
      </ThemeProvider>
    ),
  ],
  play: async ({ canvas }) => {
    const middle = (element: HTMLElement) => {
      const { top, height } = element.getBoundingClientRect();
      return top + height / 2;
    };
    const radio = canvas.getByRole('radio', { name: 'Small' });
    const distance = middle(radio) - middle(canvas.getByText('Small'));
    await expect(Math.abs(distance)).toBeLessThan(2);
  },
};
