/** @vitest-environment jsdom */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';

import { appConfig } from 'config';
import { server } from 'mocks/node';
import { renderWithProviders } from 'test/utils';

import { __entity__Db, __entity__Handlers } from '../../mocks';

import { __Feature__Uploads } from './index';

// gen:child-start
const url = `${appConfig.apiBaseUrl}/__parent__/1/__feature_path__`;
// gen:child-end
// gen:alone-start
const url = `${appConfig.apiBaseUrl}/__feature_path__`;
// gen:alone-end
const pdf = (name = 'contract.pdf') =>
  new File(['%PDF-1.7'], name, { type: 'application/pdf' });

const open = async () => {
  // `accept` is a hint: a dropped file can be anything.
  const user = userEvent.setup({ applyAccept: false });
  // gen:child-start
  renderWithProviders(<__Feature__Uploads parentId="1" />);
  // gen:child-end
  // gen:alone-start
  renderWithProviders(<__Feature__Uploads />);
  // gen:alone-end
  const list = await screen.findByRole('list', { name: '__FeatureTitle__' });
  return {
    user,
    field: screen.getByLabelText('Add a file'),
    names: () =>
      within(list)
        .getAllByRole('listitem')
        .map((row) => row.firstChild?.textContent),
  };
};

describe('__Feature__Uploads', () => {
  beforeEach(() => {
    __entity__Db.reset();
    server.use(...__entity__Handlers);
  });

  it('uploads a chosen file and lists it', async () => {
    const { user, field, names } = await open();
    const before = names();
    await user.upload(field, pdf());
    await waitFor(() => expect(names()).toEqual(['contract.pdf', ...before]));
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('says why a file cannot be uploaded, without sending it', async () => {
    const { user, field } = await open();
    const sent = vi.fn();
    server.use(http.post(url, sent));
    await user.upload(field, new File(['MZ'], 'run.exe'));
    expect(field).toHaveAccessibleDescription(/Choose a PDF, PNG or JPEG file/);
    await user.upload(
      field,
      new File([new ArrayBuffer(10_000_001)], 'scan.png', { type: 'image/png' }),
    );
    expect(field).toHaveAccessibleDescription(/larger than 10 MB/);
    expect(field).toBeInvalid();
    expect(sent).not.toHaveBeenCalled();
  });

  it('keeps a file that did not arrive, to try again', async () => {
    const { user, field, names } = await open();
    server.use(
      http.post(url, () => HttpResponse.json({}, { status: 503 }), {
        once: true,
      }),
    );
    await user.upload(field, pdf());
    expect(await screen.findByRole('alert')).toHaveTextContent('contract.pdf');
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(names()[0]).toBe('contract.pdf'));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('can be cancelled', async () => {
    const { user, field, names } = await open();
    const before = names();
    server.use(
      http.post(url, async () => {
        await delay('infinite');
      }),
    );
    await user.upload(field, pdf());
    expect(await screen.findByText('Uploading contract.pdf…')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(field).toBeEnabled());
    expect(screen.queryByRole('alert')).toBeNull();
    expect(names()).toEqual(before);
  });
});
