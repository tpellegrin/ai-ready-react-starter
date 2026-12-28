import { localeOf } from 'test/locales';

import { formatFileSize } from './index';

describe('formatFileSize', () => {
  it.each([
    [0, '0 bytes'],
    [999, '999 bytes'],
    [2_400, '2.4 kB'],
    [5_000_000, '5 MB'],
    [3_260_000_000_000, '3,260 GB'],
  ])('%d is shown as "%s"', (bytes, text) => {
    expect(formatFileSize(bytes, { locale: 'en-US' })).toBe(text);
  });

  it('uses the decimal separator of the language', () => {
    expect(formatFileSize(2_400, { locale: localeOf('pt-BR') })).toBe('2,4 kB');
  });
});
