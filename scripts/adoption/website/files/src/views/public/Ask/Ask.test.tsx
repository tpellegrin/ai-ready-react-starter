/** @vitest-environment jsdom */
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { paths } from 'globals/paths';
import { renderApp } from 'test/app';

window.HTMLElement.prototype.scrollTo = vi.fn();

const open = async () => {
  renderApp({ initialPath: paths.ask });
  await screen.findByRole('heading', { level: 1, name: 'What will it cost?' });
  return userEvent.setup();
};
/** Subject and body of the prepared e-mail. */
const letter = () => {
  const link = screen.getByRole('link', { name: 'Write to us' });
  const { protocol, pathname, searchParams } = new URL(
    link.getAttribute('href') ?? '',
  );
  return {
    to: `${protocol}${pathname}`,
    subject: searchParams.get('subject'),
    lines: searchParams.get('body')?.split('\r\n'),
  };
};

describe('Ask page', () => {
  it('estimates by the hole and writes the answers into the e-mail', async () => {
    const user = await open();
    expect(document.title).toMatch('Ask for a price · ');
    expect(screen.getByRole('status')).toHaveTextContent(
      'Type the number of holes',
    );

    await user.type(
      screen.getByRole('textbox', { name: 'How many holes?' }),
      '84',
    );
    expect(screen.getByRole('status')).toHaveTextContent('R$378');
    expect(letter()).toEqual({
      to: 'mailto:oficina@trama.example',
      subject: 'A cane seat for my chair',
      lines: expect.arrayContaining([
        'How is the cane held? Through a row of holes',
        'How many holes? 84',
        'Estimate: R$378',
      ]) as unknown,
    });
  });

  it('says so when the number cannot be a seat, and estimates nothing', async () => {
    const user = await open();
    const holes = screen.getByRole('textbox', { name: 'How many holes?' });
    await user.type(holes, '7');
    // Not while someone is still typing 72.
    expect(holes).toBeValid();
    await user.tab();
    expect(holes).toBeInvalid();
    expect(holes).toHaveAccessibleDescription(/20 to 300 holes/);
    expect(screen.getByRole('status')).not.toHaveTextContent('R$');
  });

  it('asks for nothing it does not need', async () => {
    const user = await open();
    await user.click(
      screen.getByRole('radio', { name: 'By a strip in a groove' }),
    );
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('R$260');

    await user.click(screen.getByRole('radio', { name: 'I cannot tell' }));
    expect(screen.getByRole('status')).toHaveTextContent('Send us a photo');
    expect(letter().lines).not.toContainEqual(
      expect.stringMatching('Estimate'),
    );
  });
});
