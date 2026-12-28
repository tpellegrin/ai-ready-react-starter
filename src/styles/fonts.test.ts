import fs from 'node:fs';

it('preloads a font the app uses, so nobody downloads one in vain', () => {
  const [, preloaded] =
    /rel="preload"\s+href="\/src\/(assets\/fonts\/[^"]+)"/.exec(
      fs.readFileSync('index.html', 'utf8'),
    ) ?? [];
  expect(preloaded).toBeDefined();
  expect(fs.readFileSync('src/styles/fonts.ts', 'utf8')).toContain(
    `from '${preloaded}'`,
  );
});
