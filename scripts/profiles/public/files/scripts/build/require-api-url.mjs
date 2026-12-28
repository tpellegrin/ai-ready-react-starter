// @ts-check
/**
 * A website works without an API, until a page uses the API client
 * (src/api/client.ts): from then on VITE_API_BASE_URL is required, and the
 * dev server and the build say so. vite.config.ts adds this plugin while the
 * address is not set.
 *
 * @returns {import('vite').Plugin}
 */
export const requireApiUrl = () => ({
  name: 'starter:require-api-url',
  transform(_code, id) {
    if (!/\/src\/api\/client\.ts$/.test(id.split('?')[0] ?? '')) return;
    this.error(
      'VITE_API_BASE_URL is not set, but a page uses the API client (src/api/client.ts). Set it for this build, or remove the feature that loads data. See docs/configuration.md.',
    );
  },
});
