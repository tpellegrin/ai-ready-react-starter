/** @vitest-environment jsdom */
import { QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { render } from '@testing-library/react';

import { createTestQueryClient } from 'test/utils';

import { DataProvider } from './DataProvider';

const clientOf = (wrap: (probe: React.ReactElement) => React.ReactElement) => {
  let found: unknown;
  const Probe = () => {
    found = useQueryClient();
    return null;
  };
  render(wrap(<Probe />));
  return found;
};

describe('DataProvider', () => {
  it('gives every page the same cache', () => {
    const inProvider = (probe: React.ReactElement) => (
      <DataProvider>{probe}</DataProvider>
    );
    expect(clientOf(inProvider)).toBe(clientOf(inProvider));
  });

  it('uses the cache that is already there', () => {
    const outer = createTestQueryClient();
    expect(
      clientOf((probe) => (
        <QueryClientProvider client={outer}>
          <DataProvider>{probe}</DataProvider>
        </QueryClientProvider>
      )),
    ).toBe(outer);
  });
});
