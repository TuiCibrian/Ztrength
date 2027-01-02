import { readFileSync } from 'fs';
import { join } from 'path';

const runtime = require('../withWidgetRuntime') as {
  LOCALE_RESOURCES: [string, string][];
  WIDGET_STRINGS: [string, string, string][];
  DAY_REFRESH_RECEIVER: string;
  escapeAndroidString: (value: string) => string;
  resourceXml: (locale: string) => string;
  widgetRuntimeKotlinSource: (androidPackage: string) => string;
  receiverEntry: (androidPackage: string) => unknown;
  ensureReceiver: (manifest: unknown, androidPackage: string) => unknown;
  filesFor: (androidPackage: string) => Record<string, () => string>;
};

const root = join(__dirname, '../..');
const androidPackage = 'com.ztrength.app';
const kotlin = runtime.widgetRuntimeKotlinSource(androidPackage);

it('shares one Kotlin base and helper for the day-aware widgets without touching the database', () => {
  expect(kotlin).toContain(
    'open class DayAwareWidgetProvider(widgetName: String) : ExpoWidgetsAppWidgetProvider(widgetName)'
  );
  expect(kotlin).toContain('override fun onUpdate(');
  expect(kotlin).toContain('override fun onEnabled(');
  expect(kotlin).toContain('override fun onDeleted(');
  expect(kotlin).toContain('override fun onDisabled(');
  expect(kotlin).toContain('WidgetDayRefresh.schedule(context)');
  expect(kotlin).toContain('class WidgetDayRefreshReceiver : BroadcastReceiver()');
  expect(kotlin).toContain('Intent.ACTION_BOOT_COMPLETED');
  expect(kotlin).toContain('Intent.ACTION_TIME_CHANGED');
  expect(kotlin).toContain('Intent.ACTION_TIMEZONE_CHANGED');
  expect(kotlin).toContain('alarmManager.setWindow(');
  expect(kotlin).toContain('AlarmManager.RTC_WAKEUP');
  expect(kotlin).toContain('PendingIntent.FLAG_IMMUTABLE');
  expect(kotlin).toContain('alarmManager.cancel(operation)');
  expect(kotlin).toContain('LocalDate.now(zone).plusDays(1)');
  expect(kotlin).toContain('atStartOfDay(zone)');
  expect(kotlin).toContain('ChronoUnit.DAYS.between');
  expect(kotlin).not.toContain('setExact');
  expect(kotlin).not.toMatch(/database/i);
  expect(kotlin).not.toMatch(/watermelondb/i);
});

it('rolls Today, the week bars and Water for the current local day with the shared state rules', () => {
  expect(kotlin).toContain('ManagedWidget("WorkoutToday", WorkoutTodayProvider::class.java)');
  expect(kotlin).toContain('ManagedWidget("WeeklyWorkouts", WeeklyWorkoutsProvider::class.java)');
  expect(kotlin).toContain('ManagedWidget("Water", WaterProvider::class.java)');
  expect(kotlin).toContain('val key = "__expo_widgets_${widget.name}_props"');
  expect(kotlin).toContain('"WorkoutToday" -> rollToday(props, todayKey)');
  expect(kotlin).toContain('"WeeklyWorkouts" -> rollWeekly(props, today, todayKey)');
  expect(kotlin).toContain('"Water" -> rollWater(props, todayKey)');
  expect(kotlin).toContain('updated.put("state", "expired")');
  expect(kotlin).toContain('updated.put("days", remaining)');
  expect(kotlin).toContain('if (templateId.isNotEmpty())');
  expect(kotlin).toContain('val weekStartsOn = resolveWeekStartsOn(props, oldWeeksArray)');
  expect(kotlin).toContain('val keepStreak = weeksElapsed == 1 && lastWeekMet');
  expect(kotlin).toContain('updated.put("streakLabel", zeroLabel)');
  expect(kotlin).toContain('updated.put("drunkMl", 0)');
  expect(kotlin).toContain('updated.put("dayKey", todayKey)');
  expect(kotlin).toContain('AppWidgetManager.ACTION_APPWIDGET_UPDATE');
  expect(kotlin).toContain('AppWidgetManager.EXTRA_APPWIDGET_IDS');
});

it('escapes Android string resources for the system picker', () => {
  expect(runtime.escapeAndroidString("Today's workout")).toBe("Today\\'s workout");
  expect(runtime.escapeAndroidString('a & <b>')).toBe('a &amp; &lt;b&gt;');
});

it.each(runtime.LOCALE_RESOURCES)(
  'generates the ten-language picker strings for %s and escapes them',
  (locale, qualifier) => {
    const xml = runtime.resourceXml(locale);
    const picker = JSON.parse(
      readFileSync(join(root, 'lang/locales', locale, 'widgets.json'), 'utf8')
    ).widgets.picker;
    expect(xml).toContain('<?xml version="1.0" encoding="utf-8"?>');
    for (const [resource, nameKey, descriptionKey] of runtime.WIDGET_STRINGS) {
      expect(xml).toContain(
        `<string name="${resource}_display_name">${runtime.escapeAndroidString(picker[nameKey])}</string>`
      );
      expect(xml).toContain(
        `<string name="${resource}_description">${runtime.escapeAndroidString(picker[descriptionKey])}</string>`
      );
    }
    expect(xml).not.toContain('\uFFFD');
    expect(xml).not.toContain('???');
    expect(qualifier).toBeTruthy();
  }
);

it('maps every locale to its Android values directory and covers all eight widgets', () => {
  expect(runtime.LOCALE_RESOURCES.map(([locale]) => locale).sort()).toEqual(
    [
      'de-de',
      'en-us',
      'es-es',
      'fr-fr',
      'it-it',
      'nl-nl',
      'pl-pl',
      'pt-br',
      'ru-ru',
      'tr-tr',
    ].sort()
  );
  expect(runtime.WIDGET_STRINGS).toHaveLength(8);
  const files = runtime.filesFor(androidPackage);
  for (const [locale, qualifier] of runtime.LOCALE_RESOURCES) {
    const file = `src/main/res/values-${qualifier}/expo_widgets.xml`;
    expect(files[file]?.()).toBe(runtime.resourceXml(locale));
  }
});

it('keeps the base English resource file in step with app.json', () => {
  const app = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8')).expo;
  const widgets = app.plugins.find(
    (plugin: unknown) => Array.isArray(plugin) && plugin[0] === 'expo-widgets'
  )[1].widgets as { displayName: string; description: string }[];
  const xml = readFileSync(join(root, 'android/app/src/main/res/values/expo_widgets.xml'), 'utf8');
  for (const widget of widgets) {
    expect(xml).toContain(`>${runtime.escapeAndroidString(widget.displayName)}</string>`);
    expect(xml).toContain(`>${runtime.escapeAndroidString(widget.description)}</string>`);
  }
});

it('matches the English picker names and descriptions in app.json', () => {
  const app = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8')).expo;
  const widgets = app.plugins.find(
    (plugin: unknown) => Array.isArray(plugin) && plugin[0] === 'expo-widgets'
  )[1].widgets as { name: string; displayName: string; description: string }[];
  const picker = JSON.parse(readFileSync(join(root, 'lang/locales/en-us/widgets.json'), 'utf8'))
    .widgets.picker;
  const expected: Record<string, [string, string]> = {
    Nutrition: ['nutritionName', 'nutritionDescription'],
    SmartCamera: ['smartCameraName', 'smartCameraDescription'],
    ActivityHeatmap: ['activityHeatmapName', 'activityHeatmapDescription'],
    Cycle: ['cycleName', 'cycleDescription'],
    Water: ['waterName', 'waterDescription'],
    WorkoutToday: ['todayName', 'todayDescription'],
    WeeklyWorkouts: ['weeklyWorkoutsName', 'weeklyWorkoutsDescription'],
    LatestRoutines: ['latestRoutinesName', 'latestRoutinesDescription'],
  };
  for (const widget of widgets) {
    const keys = expected[widget.name];
    expect(keys).toBeDefined();
    expect(picker[keys[0]]).toBe(widget.displayName);
    expect(picker[keys[1]]).toBe(widget.description);
  }
});

it('registers the midnight receiver in the manifest plugin idempotently', () => {
  const manifest = {
    manifest: {
      application: [
        {
          receiver: [{ $: { 'android:name': '.ExistingProvider' } }],
        },
      ],
    },
  };
  runtime.ensureReceiver(manifest, androidPackage);
  runtime.ensureReceiver(manifest, androidPackage);
  const receivers = manifest.manifest.application[0].receiver as {
    $: Record<string, string>;
    'intent-filter': { action: { $: Record<string, string> }[] }[];
  }[];
  expect(receivers.map((receiver) => receiver.$['android:name'])).toEqual([
    '.ExistingProvider',
    runtime.DAY_REFRESH_RECEIVER,
  ]);
  expect(receivers[1].$['android:exported']).toBe('true');
  expect(receivers[1]['intent-filter'][0].action.map((action) => action.$['android:name'])).toEqual(
    [
      'com.ztrength.app.action.WIDGET_DAY_REFRESH',
      'android.intent.action.BOOT_COMPLETED',
      'android.intent.action.TIME_SET',
      'android.intent.action.TIMEZONE_CHANGED',
    ]
  );
  expect(runtime.receiverEntry(androidPackage)).toEqual(receivers[1]);

  const committed = readFileSync(join(root, 'android/app/src/main/AndroidManifest.xml'), 'utf8');
  expect(committed).toContain(
    '<receiver android:name=".WidgetDayRefreshReceiver" android:exported="true">'
  );
  expect(committed).toContain('android.permission.RECEIVE_BOOT_COMPLETED');
  for (const action of [
    'com.ztrength.app.action.WIDGET_DAY_REFRESH',
    'android.intent.action.BOOT_COMPLETED',
    'android.intent.action.TIME_SET',
    'android.intent.action.TIMEZONE_CHANGED',
  ]) {
    expect(committed).toContain(`<action android:name="${action}"/>`);
  }
});

it('is registered before expo-widgets so its generated files survive prebuild', () => {
  const app = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8')).expo;
  const plugins: unknown[] = app.plugins;
  const runtimeIndex = plugins.indexOf('./plugins/withWidgetRuntime');
  const expoWidgetsIndex = plugins.findIndex(
    (plugin) => Array.isArray(plugin) && plugin[0] === 'expo-widgets'
  );
  expect(runtimeIndex).toBeGreaterThan(-1);
  expect(runtimeIndex).toBeLessThan(expoWidgetsIndex);
});

it.each(Object.entries(runtime.filesFor(androidPackage)))(
  '%s is committed to the native project',
  (file, render) => {
    expect(readFileSync(join(root, 'android/app', file), 'utf8')).toBe(render());
  }
);
