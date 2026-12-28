// @fixture-path src/utils/appFiles/__arch__/reload.ts
// @expect none
// The app's own files are no API: a website without a backend asks for them.
export const ask = (url: string) => fetch(url);
