import { readFileSync } from 'fs';
import { join } from 'path';

const { filesFor, waterProviderSource } = require('../withWaterWidget') as {
  filesFor: (androidPackage: string) => Record<string, () => string>;
  waterProviderSource: (androidPackage: string) => string;
};

const root = join(__dirname, '../..');

it('routes the widget to Water and queues + taps without opening the database', () => {
  const source = waterProviderSource('com.ztrength.app');

  expect(source).toContain('class WaterProvider : ExpoWidgetsAppWidgetProvider("Water")');
  expect(source).toContain('com.ztrength.app://?action=open-water');
  expect(source).toContain('"__expo_widgets_target_0"');
  expect(source).toContain('"__expo_widgets_target_1"');
  expect(source).toContain('Intent.FLAG_ACTIVITY_NEW_TASK');
  expect(source).toContain('super.onReceive(context, intent)');
  expect(source).not.toMatch(/database/i);
});

it('stores each tap once with its id and time, updates the shown number, and resets at midnight', () => {
  const source = waterProviderSource('com.ztrength.app');

  expect(source).toContain('UUID.randomUUID().toString()');
  expect(source).toContain('.put("id", id)');
  expect(source).toContain('.put("loggedAt", loggedAt)');
  expect(source).toContain('water-taps');
  expect(source).toContain('SimpleDateFormat("yyyy-MM-dd", Locale.US)');
  expect(source).toContain('props.optString("dayKey") == dayKey');
  expect(source).toContain('props.put("drunkMl", base + storedGlass)');
  expect(source).toContain('prefs.edit().putString(key, props.toString()).commit()');
});

it('opens Water instead of adding a guessed or zero glass when the props have no glass amount', () => {
  const source = waterProviderSource('com.ztrength.app');
  const addGlass = source.slice(source.indexOf('private fun addGlass'));

  expect(addGlass).toContain('val storedGlass = props?.optDouble("glassMl", 0.0) ?: 0.0');
  expect(addGlass).toContain('if (props == null || props.optString("state") != "ready" ||');
  expect(addGlass).toContain('!storedGlass.isFinite() || storedGlass <= 0.0) {');
  expect(addGlass).not.toContain('DEFAULT_GLASS_ML');
  expect(addGlass).not.toMatch(/base \+ 0/);
  const openWater = addGlass.indexOf('openWater(context)');
  const enqueueTap = addGlass.indexOf('enqueueTap(context, now)');
  const updateProps = addGlass.indexOf('props.put("drunkMl", base + storedGlass)');
  expect(openWater).toBeGreaterThan(-1);
  expect(openWater).toBeLessThan(enqueueTap);
  expect(enqueueTap).toBeLessThan(updateProps);
  expect(source).toContain('private fun openWater(context: Context)');
  expect(source).toContain('"__expo_widgets_target_0" -> {\n          openWater(context)');
});

it('keeps every drawable the Water layout names when release builds shrink resources', () => {
  const files = filesFor('com.ztrength.app');
  const keepFile = Object.entries(files).find(([file]) =>
    file.endsWith('src/main/res/raw/water_widget_keep.xml')
  );
  expect(keepFile).toBeDefined();
  const keepXml = keepFile![1]();
  expect(keepXml).toContain(
    '<resources xmlns:tools="http://schemas.android.com/tools" tools:keep="@drawable/water_widget_drop,@drawable/water_widget_plus" />'
  );
  const kept = new Set([...keepXml.matchAll(/@drawable\/([a-z0-9_]+)/g)].map((match) => match[1]));
  const layout = readFileSync(join(root, 'widgets/WaterWidget.android.tsx'), 'utf8');
  const drawables = [
    ...new Set(
      [...layout.matchAll(/source=\{\{\s*uri:\s*['"]([a-z0-9_]+)['"]/g)].map((match) => match[1])
    ),
  ];

  expect(drawables.length).toBeGreaterThan(0);
  for (const drawable of drawables) {
    expect(kept.has(drawable)).toBe(true);
  }
});

it.each(Object.entries(filesFor('com.ztrength.app')))(
  '%s is committed to the native project',
  (file, render) => {
    expect(readFileSync(join(root, 'android/app', file), 'utf8')).toBe(render());
  }
);
