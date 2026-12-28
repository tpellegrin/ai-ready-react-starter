import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect } from 'storybook/test';

import { Field } from 'components/Form/Field';

import { FileInput } from './index';

const Example = ({
  error,
  disabled,
}: {
  error?: string;
  disabled?: boolean;
}) => {
  const [file, setFile] = useState<File | null>(null);
  return (
    <Field label="Attachment" description="PDF, up to 5 MB." error={error}>
      {(control) => (
        <FileInput
          {...control}
          accept="application/pdf"
          disabled={disabled}
          file={file}
          onSelect={setFile}
        />
      )}
    </Field>
  );
};

const meta = {
  title: 'Components/Form/FileInput',
  component: Example,
} satisfies Meta<typeof Example>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const field = canvas.getByLabelText<HTMLInputElement>('Attachment');
    await expect(field).toHaveAccessibleDescription(
      'PDF, up to 5 MB. or drop it here',
    );
    await userEvent.tab();
    await expect(field).toHaveFocus();
    const report = new File(['x'.repeat(2_400)], 'report.pdf', {
      type: 'application/pdf',
    });
    await userEvent.upload(field, report);
    await expect(canvas.getByText('report.pdf (2.4 kB)')).toBeVisible();
    await expect(field).toHaveAccessibleDescription(
      'PDF, up to 5 MB. report.pdf (2.4 kB)',
    );
    // The same file again is a choice, not a no-op.
    await userEvent.upload(field, report);
    await expect(canvas.getByText('report.pdf (2.4 kB)')).toBeVisible();
  },
};

export const Invalid: Story = {
  args: { error: 'This file is larger than 5 MB.' },
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText('Attachment')).toBeInvalid();
  },
};

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText('Attachment')).toBeDisabled();
  },
};
