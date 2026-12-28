/** @vitest-environment jsdom */
import { render } from '@testing-library/react';

import { appConfig } from 'config';

import { PageTitle } from './index';

describe('PageTitle', () => {
  it('names the document after the page, and follows its title', () => {
    const { rerender } = render(<PageTitle>Item</PageTitle>);
    expect(document.title).toBe(`Item · ${appConfig.appName}`);
    rerender(<PageTitle>Desk lamp</PageTitle>);
    expect(document.title).toBe(`Desk lamp · ${appConfig.appName}`);
  });

  it('leaves the name to the next page while its own is fading out', () => {
    const page = (title: string, isLeaving: boolean) => (
      <div inert={isLeaving}>
        <PageTitle>{title}</PageTitle>
      </div>
    );
    const { rerender } = render(page('Item', false));
    document.title = 'Next page';
    rerender(page('Item', true));
    rerender(page('Desk lamp', true));
    expect(document.title).toBe('Next page');
  });
});
