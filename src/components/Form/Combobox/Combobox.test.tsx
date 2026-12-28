/** @vitest-environment jsdom */
import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';

import { renderWithProviders } from 'test/utils';

import { Combobox, type ComboboxProps } from './index';

type Item = { id: string; name: string };
const item = (name: string): Item => ({ id: name, name });

/** The caller's side, driven step by step by the test. */
let answer: (names: string[]) => void = () => undefined;
const onSearch = vi.fn();
const onChange = vi.fn();
const onRetry = vi.fn();

const Example = (
  props: Partial<ComboboxProps<Item>> & { initial?: Item | null },
) => {
  const [value, setValue] = useState(props.initial ?? null);
  const [options, setOptions] = useState<Item[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  answer = (names) => {
    act(() => {
      setOptions(names.map(item));
      setIsLoading(false);
    });
  };
  return (
    <>
      <Combobox<Item>
        aria-label="Item"
        value={value}
        onChange={(next) => {
          onChange(next?.name ?? null);
          setValue(next);
        }}
        // A new array on every render, as in `data ?? []`.
        options={[...options]}
        isLoading={isLoading}
        onSearch={(term) => {
          onSearch(term);
          setIsLoading(true);
        }}
        getKey={({ id }) => id}
        getLabel={({ name }) => name}
        delayMs={0}
        {...props}
      />
      <button type="button" onClick={() => setValue(item('Set outside'))}>
        Set
      </button>
      <button type="button" onClick={() => setValue(null)}>
        Reset
      </button>
    </>
  );
};

const field = () => screen.getByRole('combobox', { name: 'Item' });
const highlighted = () => {
  const id = field().getAttribute('aria-activedescendant');
  return id ? document.getElementById(id)?.textContent : null;
};
const settle = () => act(() => new Promise((done) => setTimeout(done, 5)));

describe('Combobox', () => {
  it('asks for nothing before it is used, then for every option', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Example />);
    await settle();
    expect(onSearch).not.toHaveBeenCalled();
    await user.click(field());
    expect(onSearch.mock.calls).toEqual([['']]);
  });

  it('never lets Enter choose from the options of an earlier text', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Example />);
    await user.click(field());
    answer(['Alpha', 'Beta']);
    await user.keyboard('{ArrowDown}');
    expect(highlighted()).toBe('Alpha');

    // Typed, and Enter before the answer: "Alpha" is not what was asked for.
    await user.keyboard('gam');
    expect(highlighted()).toBeNull();
    await user.keyboard('{Enter}');
    await settle();
    await user.keyboard('{Enter}');
    expect(onChange).not.toHaveBeenCalled();
    expect(field()).toHaveValue('gam');
    expect(field()).toHaveAttribute('aria-expanded', 'true');

    answer(['Gamma', 'Gambit']);
    expect(highlighted()).toBe('Gamma');
    await user.keyboard('{Enter}');
    expect(onChange.mock.calls).toEqual([['Gamma']]);
  });

  it('chooses what is clicked, also while other options are on their way', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Example delayMs={60_000} />);
    await user.click(field());
    answer(['Alpha', 'Beta']);
    await user.keyboard('bet');
    // Moving the caret leaves the list open.
    await user.click(field());
    await user.click(screen.getByRole('option', { name: 'Beta' }));
    expect(onChange.mock.calls).toEqual([['Beta']]);
    expect(field()).toHaveValue('Beta');
    expect(field()).toHaveAttribute('aria-expanded', 'false');

    expect(onSearch.mock.calls).toEqual([['']]);
  });

  it('keeps the highlight while the same options render again, and moves it when they change', async () => {
    const user = userEvent.setup();
    const { rerender } = renderWithProviders(<Example />);
    await user.type(field(), 'a');
    await settle();
    answer(['Alpha', 'Beta', 'Gamma']);
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(highlighted()).toBe('Gamma');
    rerender(<Example />);
    expect(highlighted()).toBe('Gamma');

    // Fewer options now: the third is gone, and must not become the choice.
    answer(['Alpha']);
    expect(highlighted()).toBe('Alpha');
    await user.keyboard('{Enter}');
    expect(onChange.mock.calls).toEqual([['Alpha']]);
  });

  it('chooses nothing by leaving: neither with Tab nor with a click elsewhere', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Example initial={item('Alpha')} />);
    for (const leave of [() => user.tab(), () => user.click(document.body)]) {
      await user.click(field());
      await user.keyboard('b');
      await settle();
      answer(['Beta']);
      expect(highlighted()).toBe('Beta');
      await leave();
      expect(field()).toHaveValue('Alpha');
      expect(field()).toHaveAttribute('aria-expanded', 'false');
    }
    expect(onChange).not.toHaveBeenCalled();
  });

  it('keeps the choice when Escape is pressed with the list closed', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Example initial={item('Alpha')} />);
    await user.tab();
    await user.keyboard('{Escape}');
    expect(field()).toHaveValue('Alpha');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('shows a value that is set from outside', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Example />);
    await user.click(screen.getByRole('button', { name: 'Set' }));
    expect(field()).toHaveValue('Set outside');
  });

  it('is empty after a reset, also when the pointer left the list with the click', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Example />);
    await user.type(field(), 'al');
    await settle();
    answer(['Alpha']);
    // As in browsers: the list closes under the pointer, which "leaves" it
    // before the new value is back.
    onChange.mockImplementationOnce(() => {
      fireEvent.mouseLeave(screen.getByRole('listbox', { hidden: true }));
    });
    await user.click(screen.getByRole('option', { name: 'Alpha' }));
    expect(field()).toHaveValue('Alpha');
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(field()).toHaveValue('');
  });

  it('lets Enter submit the form when the list is closed, not while choosing', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    renderWithProviders(
      <form onSubmit={onSubmit}>
        <Example />
        <button type="submit">Save</button>
      </form>,
    );
    await user.type(field(), 'al');
    await settle();
    answer(['Alpha']);
    await user.keyboard('{Enter}');
    expect(onSubmit).not.toHaveBeenCalled();
    await user.keyboard('{Enter}');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('loads again when a list that failed is opened again', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Example error="Did not load." onRetry={onRetry} />);
    await user.click(field());
    expect(onRetry).not.toHaveBeenCalled();
    await user.keyboard('{Escape}');
    await user.click(field());
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onSearch).toHaveBeenCalledTimes(1);
  });
});
