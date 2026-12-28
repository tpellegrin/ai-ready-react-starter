/**
 * The day it is for the person, as `<input type="date">` holds it and APIs
 * write it: "2026-05-04". `toISOString()` would give the day in Greenwich,
 * which is yesterday or tomorrow for half of the world, for hours each day.
 * Plain dates compare as text: `paidOn > toPlainDate(new Date())`.
 */
export const toPlainDate = (date: Date): string =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-');
