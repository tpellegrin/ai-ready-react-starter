export const formatConfigIssues = (issues: readonly string[]): string =>
  [
    'Invalid application configuration:',
    ...issues.map((issue) => `  - ${issue}`),
    'See .env.example and docs/configuration.md.',
  ].join('\n');

export class ConfigError extends Error {
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(formatConfigIssues(issues));
    this.name = 'ConfigError';
    this.issues = issues;
  }
}
