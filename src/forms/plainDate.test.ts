import { toPlainDate } from './plainDate';

describe('toPlainDate', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ['America/Sao_Paulo', '2026-05-04T01:30:00Z', '2026-05-03'],
    ['Pacific/Auckland', '2026-12-31T20:00:00Z', '2027-01-01'],
    ['UTC', '2026-02-09T23:59:00Z', '2026-02-09'],
  ])('is the day in %s', (timeZone, moment, day) => {
    vi.stubEnv('TZ', timeZone);
    expect(toPlainDate(new Date(moment))).toBe(day);
  });
});
