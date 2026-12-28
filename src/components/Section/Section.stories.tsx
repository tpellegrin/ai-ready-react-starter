import type { Meta, StoryObj } from '@storybook/react-vite';
import { useId } from 'react';
import { expect } from 'storybook/test';

import { ButtonLink } from 'components/Button';
import { Flex } from 'components/Flex';
import { Field } from 'components/Form/Field';
import { Input } from 'components/Form/Input';
import { InlineAlert } from 'components/InlineAlert';
import { LinkBase } from 'components/LinkBase';
import { Text } from 'components/Text';

import { Section } from './index';

const Example = ({
  tone,
}: {
  tone: 'plain' | 'muted' | 'accent' | 'inverse';
}) => {
  const id = useId();
  return (
    <Section tone={tone} aria-labelledby={id}>
      <Flex direction="column" gap="md">
        <Text as="h2" id={id} variant="headingLg">
          {`The ${tone} ground`}
        </Text>
        <Text color="secondary">
          Everything on it stays readable, whatever the brand’s colors are, and{' '}
          <LinkBase
            href="https://example.com"
            style={{ textDecoration: 'underline' }}
          >
            links
          </LinkBase>{' '}
          do, too.
        </Text>
        <Field label="Your name" description="As it should appear.">
          {(control) => <Input {...control} />}
        </Field>
        <InlineAlert tone="error" title="That did not work">
          Try again in a moment.
        </InlineAlert>
        <Flex gap="sm" flexWrap="wrap">
          <ButtonLink isCompact href="https://example.com" label="Main step" />
          <ButtonLink
            isCompact
            variant="secondary"
            href="https://example.com"
            label="Another way"
          />
        </Flex>
      </Flex>
    </Section>
  );
};

/** Bands of a page. axe checks the contrast of everything in them. */
const meta = {
  title: 'Components/Section',
  component: Section,
  args: { children: null },
  render: ({ tone = 'plain' }) => <Example tone={tone} />,
} satisfies Meta<typeof Section>;
export default meta;
type Story = StoryObj<typeof meta>;

const inkOf = (element: HTMLElement) => getComputedStyle(element).color;

export const Plain: Story = {};
export const Muted: Story = { args: { tone: 'muted' } };

export const Accent: Story = {
  args: { tone: 'accent' },
  play: async ({ canvas }) => {
    const heading = canvas.getByRole('heading', { level: 2 });
    // One ink for everything: controls, too.
    await expect(inkOf(canvas.getByRole('textbox'))).toBe(inkOf(heading));
  },
};

export const Inverse: Story = {
  args: { tone: 'inverse' },
  play: async ({ canvas }) => {
    const band = canvas.getByRole('region', { name: 'The inverse ground' });
    await expect(getComputedStyle(band).colorScheme).toBe('dark');
    const main = canvas.getByRole('link', { name: 'Main step' });
    // The button turns around: its ground is the text's ink.
    await expect(getComputedStyle(main).backgroundColor).toBe(
      inkOf(canvas.getByRole('heading', { level: 2 })),
    );
  },
};
