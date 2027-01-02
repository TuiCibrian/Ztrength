import { readFileSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '../..');
const app = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8')).expo;

it('configures both platforms, previews, identities, and existing compact Android dimensions', () => {
  const [name, config] = app.plugins.find(
    (plugin: unknown) => Array.isArray(plugin) && plugin[0] === 'expo-widgets'
  );
  expect(name).toBe('expo-widgets');
  expect(config.enableAndroid).toBe(true);
  expect(config.bundleIdentifier).toBe(`${app.ios.bundleIdentifier}.ExpoWidgetsTarget`);
  expect(config.groupIdentifier).toBe(`group.${app.ios.bundleIdentifier}`);
  expect(config.widgets.map((widget: { name: string }) => widget.name)).toEqual([
    'Nutrition',
    'SmartCamera',
    'ActivityHeatmap',
    'Cycle',
    'Water',
    'WorkoutToday',
    'WeeklyWorkouts',
    'LatestRoutines',
  ]);
  expect(config.widgets[0].android).toMatchObject({
    minWidth: 250,
    minHeight: 40,
    targetCellWidth: 4,
    targetCellHeight: 1,
  });
  expect(config.widgets[1].android).toMatchObject({ targetCellWidth: 1, targetCellHeight: 1 });
  expect(config.widgets[2].android).toMatchObject({
    minWidth: 110,
    minHeight: 40,
    targetCellWidth: 2,
    targetCellHeight: 1,
  });
  const activityInfo = readFileSync(
    join(root, 'android/app/src/main/res/xml/activity_heatmap_info.xml'),
    'utf8'
  );
  expect(activityInfo).toContain('android:minWidth="110dp"');
  expect(activityInfo).toContain('android:minHeight="40dp"');
  expect(activityInfo).toContain('android:targetCellWidth="2"');
  expect(activityInfo).toContain('android:targetCellHeight="1"');
  expect(config.widgets[3].android).toMatchObject({ targetCellWidth: 2, targetCellHeight: 1 });
  expect(config.widgets[4].android).toMatchObject({
    minWidth: 250,
    minHeight: 40,
    targetCellWidth: 4,
    targetCellHeight: 1,
  });
  expect(config.widgets[0].ios.supportedFamilies).toEqual(['systemSmall', 'systemMedium']);
  expect(config.widgets[1].ios.supportedFamilies).toEqual(['systemSmall']);
  expect(config.widgets[2].ios.supportedFamilies).toEqual(['systemSmall', 'systemMedium']);
  expect(config.widgets[3].ios.supportedFamilies).toEqual(['systemSmall']);
  expect(config.widgets[4].ios.supportedFamilies).toEqual(['systemSmall', 'systemMedium']);
  for (const widget of config.widgets) {
    expect(readFileSync(join(root, widget.ios.initialLayout), 'utf8')).toContain("'widget'");
    expect(readFileSync(join(root, widget.android.initialLayout), 'utf8')).toContain("'widget'");
  }

  const waterInfo = readFileSync(join(root, 'android/app/src/main/res/xml/water_info.xml'), 'utf8');
  expect(waterInfo).toContain('android:minWidth="250dp"');
  expect(waterInfo).toContain('android:minHeight="40dp"');
  expect(waterInfo).toContain('android:targetCellWidth="4"');
  expect(waterInfo).toContain('android:targetCellHeight="1"');
  expect(waterInfo).toContain('android:description="@string/water_description"');
  const waterStrings = readFileSync(
    join(root, 'android/app/src/main/res/values/expo_widgets.xml'),
    'utf8'
  );
  expect(waterStrings).toContain('<item>Water</item>');
  expect(waterStrings).toContain('name="water_display_name">Water<');
  expect(waterStrings).toContain(config.widgets[4].description);
  const layoutRegistry = JSON.parse(
    readFileSync(
      join(root, 'android/app/src/main/expo-widgets-layout-registry.config.json'),
      'utf8'
    )
  ) as { widgets: { name: string; initialLayout: string }[] };
  expect(layoutRegistry.widgets.find((widget) => widget.name === 'Water')).toEqual({
    name: 'Water',
    initialLayout: 'widgets/WaterWidget.android.tsx',
  });
  const iosLayoutRegistry = JSON.parse(
    readFileSync(join(root, 'ios/ExpoWidgetsTarget/ExpoWidgetsLayoutRegistry.config.json'), 'utf8')
  ) as { widgets: { name: string; initialLayout: string }[] };
  expect(iosLayoutRegistry.widgets.find((widget) => widget.name === 'Water')).toEqual({
    name: 'Water',
    initialLayout: 'widgets/WaterWidget.tsx',
  });
  const manifest = readFileSync(join(root, 'android/app/src/main/AndroidManifest.xml'), 'utf8');
  expect(manifest).toContain('android:name=".WaterProvider"');
  expect(manifest).toContain('android:resource="@xml/water_info"');
  expect(manifest).toContain('android:value="Water"');

  const workoutWidgets = [
    {
      name: 'WorkoutToday',
      provider: 'WorkoutTodayProvider',
      info: 'workout_today_info',
      resource: 'workout_today',
      minHeight: 40,
      targetCellHeight: 1,
      displayName: "Today's workout",
      description: "Shows today's workout and starts it",
    },
    {
      name: 'WeeklyWorkouts',
      provider: 'WeeklyWorkoutsProvider',
      info: 'weekly_workouts_info',
      resource: 'weekly_workouts',
      minHeight: 110,
      targetCellHeight: 2,
      displayName: 'Workouts per week',
      description: 'Shows weekly workouts and your streak',
    },
    {
      name: 'LatestRoutines',
      provider: 'LatestRoutinesProvider',
      info: 'latest_routines_info',
      resource: 'latest_routines',
      minHeight: 110,
      targetCellHeight: 2,
      displayName: 'Latest routines',
      description: 'Shows your latest routines',
    },
  ];
  workoutWidgets.forEach((expected, index) => {
    const widget = config.widgets[index + 5];
    expect(widget.name).toBe(expected.name);
    expect(widget.android).toMatchObject({
      minWidth: 250,
      minHeight: expected.minHeight,
      targetCellWidth: 4,
      targetCellHeight: expected.targetCellHeight,
    });
    expect(widget.ios.supportedFamilies).toEqual(['systemSmall', 'systemMedium']);
    for (const layout of [widget.ios.initialLayout, widget.android.initialLayout]) {
      expect(readFileSync(join(root, layout), 'utf8')).toContain("'widget'");
    }

    const info = readFileSync(
      join(root, `android/app/src/main/res/xml/${expected.info}.xml`),
      'utf8'
    );
    expect(info).toContain('android:minWidth="250dp"');
    expect(info).toContain(`android:minHeight="${expected.minHeight}dp"`);
    expect(info).toContain('android:targetCellWidth="4"');
    expect(info).toContain(`android:targetCellHeight="${expected.targetCellHeight}"`);
    expect(info).toContain(`android:description="@string/${expected.resource}_description"`);
    expect(waterStrings).toContain(`<item>${expected.name}</item>`);
    expect(waterStrings).toContain(`name="${expected.resource}_display_name"`);
    expect(waterStrings).toContain(expected.description.replace(/'/g, "\\'"));
    expect(manifest).toContain(`android:name=".${expected.provider}"`);
    expect(manifest).toContain(`android:resource="@xml/${expected.info}"`);
    expect(manifest).toContain(`android:value="${expected.name}"`);
    expect(layoutRegistry.widgets.find((entry) => entry.name === expected.name)).toEqual({
      name: expected.name,
      initialLayout: widget.android.initialLayout,
    });
    expect(iosLayoutRegistry.widgets.find((entry) => entry.name === expected.name)).toEqual({
      name: expected.name,
      initialLayout: widget.ios.initialLayout,
    });
  });
  expect(waterStrings).toContain("Today\\'s workout");
  expect(waterStrings).toContain("Shows today\\'s workout and starts it");

  const source = readFileSync(join(root, 'ios/ExpoWidgetsTarget/Info.plist'), 'utf8');
  expect(source).toContain(`<string>${app.version}</string>`);
  expect(source).toContain(`<string>${app.ios.buildNumber}</string>`);
  for (const path of [
    'ios/ExpoWidgetsTarget/ExpoWidgetsTarget.entitlements',
    'ios/MusclogLiftLogRepeat/MusclogLiftLogRepeat.entitlements',
  ]) {
    expect(readFileSync(join(root, path), 'utf8')).toContain(config.groupIdentifier);
  }
});

// WidgetKit refuses to archive an image larger than the widget itself
// (`ArchivingError.imageTooLarge`) and silently keeps the last good render, so the camera tile's
// artwork must stay well under a small widget's pixel size (about 1073x976 px on a 3x phone).
it('keeps the camera widget artwork small enough for WidgetKit to archive', () => {
  const png = readFileSync(join(root, 'assets/camera-widget.png'));
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);

  expect(Math.max(width, height)).toBeLessThanOrEqual(512);
});
