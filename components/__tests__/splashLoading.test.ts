import { readFileSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..', '..');

function code(...segments: string[]): string {
  return readFileSync(join(root, ...segments), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

describe('SplashLoading', () => {
  const source = code('components', 'SplashLoading.native.tsx');

  it('uses inline styles and the same dark background and artwork as the native splash', () => {
    const appJson = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8'));
    const plugin = appJson.expo.plugins.find(
      (entry: unknown) => Array.isArray(entry) && entry[0] === 'expo-splash-screen'
    );
    const native = plugin[1];

    expect(source).not.toMatch(/className=/);
    expect(source).toContain(`const SPLASH_BACKGROUND = '${native.backgroundColor}'`);
    expect(source).toContain(`require('@/${native.image.slice(2)}')`);
    expect(source).toContain(`const SPLASH_SIZE = ${native.imageWidth};`);
    expect(source).toContain('backgroundColor: SPLASH_BACKGROUND');
  });

  it('stays still, like the native splash it takes over from', () => {
    expect(source).not.toMatch(/reanimated/);
  });
});
