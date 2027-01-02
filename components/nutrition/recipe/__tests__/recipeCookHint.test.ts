import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '../../../..');

describe('recipe detail cook mode explanation', () => {
  it('is gone from the screen and from all ten languages', () => {
    expect(readFileSync(join(__dirname, '../RecipeScreen.tsx'), 'utf8')).not.toContain('cookHint');
    const locales = readdirSync(join(root, 'lang', 'locales'), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
    expect(locales).toHaveLength(10);
    for (const locale of locales) {
      const messages = JSON.parse(
        readFileSync(join(root, 'lang', 'locales', locale, 'food.json'), 'utf8')
      );
      expect(messages.food.recipe.detail).not.toHaveProperty('cookHint');
    }
  });
});
