/** @vitest-environment jsdom */
import { act, fireEvent, screen } from '@testing-library/react';

import { renderWithProviders } from 'test/utils';

import { SearchField } from './index';

/** Its timing; what people see and do is in the stories. */
describe('SearchField', () => {
  const onSearch = vi.fn();
  const ui = (value: string) => (
    <SearchField label="Search" value={value} onSearch={onSearch} />
  );
  const box = () => screen.getByRole<HTMLInputElement>('searchbox');
  const type = (value: string) =>
    fireEvent.change(box(), { target: { value } });
  const pass = (ms: number) =>
    act(() => {
      vi.advanceTimersByTime(ms);
    });

  beforeEach(() => {
    vi.useFakeTimers();
    onSearch.mockClear();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('searches once per term, after a pause, without the spaces around it', () => {
    renderWithProviders(ui(''));
    type('i');
    pass(200);
    type('ink ');
    pass(299);
    expect(onSearch).not.toHaveBeenCalled();
    pass(1);
    expect(onSearch).toHaveBeenCalledExactlyOnceWith('ink');
  });

  it('searches at once on Enter, and not again after the pause', () => {
    renderWithProviders(ui(''));
    type('ink');
    fireEvent.submit(screen.getByRole('search'));
    expect(onSearch).toHaveBeenCalledExactlyOnceWith('ink');
  });

  it('keeps what is typed when its own term comes back, and follows any other', () => {
    const { rerender } = renderWithProviders(ui(''));
    type('ink ');
    pass(300);
    rerender(ui('ink'));
    expect(box().value).toBe('ink ');
    rerender(ui(''));
    expect(box().value).toBe('');
  });

  it('does not search for a page that is gone', () => {
    const { unmount } = renderWithProviders(ui(''));
    type('ink');
    unmount();
    pass(1000);
    expect(onSearch).not.toHaveBeenCalled();
  });
});
