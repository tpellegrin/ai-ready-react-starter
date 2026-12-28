import { localeOf } from 'test/locales';

import { formatDate } from './index';

describe('formatDate', () => {
  beforeEach(() => {
    vi.stubEnv('TZ', 'America/Sao_Paulo');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('shows a plain date as written, west of Greenwich too', () => {
    // The trap this helper avoids:
    expect(new Date('2026-05-01').getDate()).toBe(30);
    expect(formatDate('2026-05-01', { locale: 'en-US' })).toBe('May 1, 2026');
    expect(formatDate('2026-05-01', { locale: localeOf('pt-BR') })).toBe(
      '1 de mai. de 2026',
    );
  });

  it("shows a moment in the user's own time zone", () => {
    expect(
      formatDate('2026-05-01T01:30:00.000Z', {
        locale: 'en-US',
        timeStyle: 'short',
      }).replaceAll(/\s/g, ' '),
    ).toBe('Apr 30, 2026, 10:30 PM');
  });
});
