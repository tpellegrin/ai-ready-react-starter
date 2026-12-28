/** @vitest-environment jsdom */
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderWithProviders } from 'test/utils';

import { ErrorBoundary } from '.';

describe('ErrorBoundary', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('keeps the rest of the page, reports the crash and can try again', async () => {
    const crash = new Error('no data');
    const state = { isBroken: true };
    const Chart = () => {
      if (state.isBroken) throw crash;
      return <p>Chart</p>;
    };
    const onError = vi.fn();
    renderWithProviders(
      <>
        <h1>Report</h1>
        <ErrorBoundary onError={onError}>
          <Chart />
        </ErrorBoundary>
      </>,
    );
    expect(screen.getByRole('heading', { name: 'Report' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
    expect(onError).toHaveBeenCalledOnce();
    expect(console.error).toHaveBeenCalledWith('[unexpected]', crash);

    state.isBroken = false;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByText('Chart')).toBeInTheDocument();
  });

  it('shows a fallback of your own', () => {
    renderWithProviders(
      <ErrorBoundary fallback={<p>The chart is not available.</p>}>
        {(() => {
          const Chart = (): never => {
            throw new Error('no data');
          };
          return <Chart />;
        })()}
      </ErrorBoundary>,
    );
    expect(screen.getByText('The chart is not available.')).toBeInTheDocument();
  });
});
