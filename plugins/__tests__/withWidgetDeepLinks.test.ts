const { widgetProviderSource } = require('../withWidgetDeepLinks');

it.each([
  ['Nutrition', 'open-nutrition'],
  ['SmartCamera', 'open-camera'],
  ['Cycle', 'open-cycle'],
  ['ActivityHeatmap', 'open-home'],
])('routes %s clicks without requiring the JS process', (name, action) => {
  const source = widgetProviderSource('com.ztrength.app', name, action);
  expect(source).toContain(`class ${name}Provider : ExpoWidgetsAppWidgetProvider("${name}")`);
  expect(source).toContain(`Uri.parse("com.ztrength.app://?action=${action}")`);
  expect(source).toContain('Intent.FLAG_ACTIVITY_NEW_TASK');
  expect(source).toContain(`== "${name}"`);
  expect(source).toContain('== "__expo_widgets_target_0"');
  expect(source).toContain('super.onReceive(context, intent)');
});
