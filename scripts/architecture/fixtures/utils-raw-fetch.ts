// @fixture-path src/utils/__arch__/rawFetch.ts
// @expect no-restricted-globals: Requests go through apiClient
// The exception for src/utils/appFiles is none for its neighbors.
export const load = () => fetch('/api/items');
