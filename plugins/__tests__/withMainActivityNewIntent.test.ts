import { readFileSync } from 'fs';
import { join } from 'path';

const { addNewIntent } = require('../withMainActivityNewIntent') as {
  addNewIntent: (contents: string) => string;
};

const root = join(__dirname, '../..');
const MAIN_ACTIVITY = 'android/app/src/main/java/com/ztrength/app/MainActivity.kt';

const TEMPLATE = `package com.ztrength.app
import expo.modules.splashscreen.SplashScreenManager

import android.os.Build
import android.os.Bundle

import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

import expo.modules.ReactActivityDelegateWrapper

class MainActivity : ReactActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    // Set the theme to AppTheme BEFORE onCreate to support
    // coloring the background, status bar, and navigation bar.
    // This is required for expo-splash-screen.
    // setTheme(R.style.AppTheme);
    // @generated begin expo-splashscreen - expo prebuild (DO NOT MODIFY) sync-f3ff59a738c56c9a6119210cb55f0b613eb8b6af
    SplashScreenManager.registerOnActivity(this)
    // @generated end expo-splashscreen
    super.onCreate(null)
  }

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "main"

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate {
    return ReactActivityDelegateWrapper(
          this,
          BuildConfig.IS_NEW_ARCHITECTURE_ENABLED,
          object : DefaultReactActivityDelegate(
              this,
              mainComponentName,
              fabricEnabled
          ){})
  }

  /**
    * Align the back button behavior with Android S
    * where moving root activities to background instead of finishing activities.
    * @see <a href="https://developer.android.com/reference/android/app/Activity#onBackPressed()">onBackPressed</a>
    */
  override fun invokeDefaultOnBackPressed() {
      if (Build.VERSION.SDK_INT <= Build.VERSION_CODES.R) {
          if (!moveTaskToBack(false)) {
              // For non-root activities, use the default implementation to finish them.
              super.invokeDefaultOnBackPressed()
          }
          return
      }

      // Use the default back button implementation on Android S
      // because it's doing more than [Activity.moveTaskToBack] in fact.
      super.invokeDefaultOnBackPressed()
  }
}
`;

it('adopts the new intent only while React has no context, before calling super', () => {
  const result = addNewIntent(TEMPLATE);

  expect(result).toContain('import android.content.Intent');
  expect(result).toContain(
    '  override fun onNewIntent(intent: Intent) {\n    if (reactDelegate?.currentReactContext == null) {\n      setIntent(intent)\n    }\n    super.onNewIntent(intent)\n  }'
  );
  const setIntent = result.indexOf('setIntent(intent)');
  const superCall = result.indexOf('super.onNewIntent(intent)');
  expect(setIntent).toBeGreaterThan(-1);
  expect(superCall).toBeGreaterThan(setIntent);
});

it('is idempotent and fails loudly when the template changes shape', () => {
  const once = addNewIntent(TEMPLATE);

  expect(addNewIntent(once)).toBe(once);
  expect(() => addNewIntent('package com.ztrength.app\n')).toThrow(/MainActivity/);
});

it('is mirrored in the committed MainActivity.kt', () => {
  expect(readFileSync(join(root, MAIN_ACTIVITY), 'utf8')).toBe(addNewIntent(TEMPLATE));
});

it('is registered in app.json', () => {
  const config = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8'));
  expect(config.expo.plugins).toContain('./plugins/withMainActivityNewIntent');
});
