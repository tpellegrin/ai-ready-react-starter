/** @vitest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';

import { brand } from 'styles/themes/brand';

import { ButtonBase } from './index';

const renderButton = (ui: React.ReactElement) =>
  render(<ThemeProvider theme={brand}>{ui}</ThemeProvider>);

describe('ButtonBase', () => {
  it('has the focus after a click, also where the browser does not give it (Safari)', () => {
    renderButton(<ButtonBase>Edit</ButtonBase>);
    const button = screen.getByRole('button');
    // Only the click: no browser default moved the focus before it.
    fireEvent.click(button, { detail: 1 });
    expect(button).toHaveFocus();
  });

  it('leaves the focus alone when something around it prevents the press', async () => {
    renderButton(
      <>
        <input aria-label="City" />
        <div
          role="presentation"
          onMouseDown={(event) => event.preventDefault()}
        >
          <ButtonBase>Try again</ButtonBase>
        </div>
      </>,
    );
    const input = screen.getByRole('textbox');
    await userEvent.click(input);
    await userEvent.click(screen.getByRole('button'));
    expect(input).toHaveFocus();
  });

  it('leaves the focus in the field that submits a form with Enter', async () => {
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    renderButton(
      <form onSubmit={onSubmit}>
        <input aria-label="Name" />
        <ButtonBase type="submit">Save</ButtonBase>
      </form>,
    );
    const input = screen.getByRole('textbox');
    await userEvent.type(input, 'Ada{Enter}');
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(input).toHaveFocus();
  });
});
