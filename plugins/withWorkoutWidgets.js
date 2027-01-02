const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

function workoutTodayProviderSource(androidPackage) {
  return `package ${androidPackage}

import android.content.Context
import android.content.Intent
import android.net.Uri
import org.json.JSONObject

class WorkoutTodayProvider : DayAwareWidgetProvider("WorkoutToday") {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == "expo.modules.widgets.ACTION_WIDGET_INTERACTION" &&
        intent.getStringExtra("expo.modules.widgets.extra.SOURCE") == "WorkoutToday") {
      when (intent.getStringExtra("expo.modules.widgets.extra.TARGET")) {
        "__expo_widgets_target_0" -> {
          open(context, "com.ztrength.app://?action=open-workouts")
          return
        }
        "__expo_widgets_target_1" -> {
          open(context, startWorkoutUrl(context) ?: "com.ztrength.app://?action=open-workouts")
          return
        }
      }
    }
    super.onReceive(context, intent)
  }

  private fun startWorkoutUrl(context: Context): String? {
    val prefs = context.getSharedPreferences("expo.modules.widgets", Context.MODE_PRIVATE)
    val raw = prefs.getString("__expo_widgets_WorkoutToday_props", null) ?: return null
    val props = runCatching { JSONObject(raw) }.getOrNull() ?: return null
    if (props.optString("state") != "ready") {
      return null
    }
    val templateId = props.optString("templateId")
    if (templateId.isEmpty()) {
      return null
    }
    val builder = Uri.parse("com.ztrength.app://?action=start-workout").buildUpon()
      .appendQueryParameter("templateId", templateId)
    val planId = props.optString("planId")
    if (planId.isNotEmpty()) {
      builder.appendQueryParameter("planId", planId)
    }
    return builder.build().toString()
  }

  private fun open(context: Context, url: String) {
    context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))
      .setPackage(context.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
  }
}
`;
}

function weeklyWorkoutsProviderSource(androidPackage) {
  return `package ${androidPackage}

import android.content.Context
import android.content.Intent
import android.net.Uri

class WeeklyWorkoutsProvider : DayAwareWidgetProvider("WeeklyWorkouts") {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == "expo.modules.widgets.ACTION_WIDGET_INTERACTION" &&
        intent.getStringExtra("expo.modules.widgets.extra.SOURCE") == "WeeklyWorkouts" &&
        intent.getStringExtra("expo.modules.widgets.extra.TARGET") == "__expo_widgets_target_0") {
      open(context, "com.ztrength.app://?action=open-calendar")
      return
    }
    super.onReceive(context, intent)
  }

  private fun open(context: Context, url: String) {
    context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))
      .setPackage(context.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
  }
}
`;
}

function latestRoutinesProviderSource(androidPackage) {
  return `package ${androidPackage}

import android.content.Context
import android.content.Intent
import android.net.Uri
import expo.modules.widgets.ExpoWidgetsAppWidgetProvider
import org.json.JSONObject

class LatestRoutinesProvider : ExpoWidgetsAppWidgetProvider("LatestRoutines") {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == "expo.modules.widgets.ACTION_WIDGET_INTERACTION" &&
        intent.getStringExtra("expo.modules.widgets.extra.SOURCE") == "LatestRoutines") {
      val target = intent.getStringExtra("expo.modules.widgets.extra.TARGET")
      if (target == "__expo_widgets_target_0") {
        open(context, "com.ztrength.app://?action=open-workouts")
        return
      }
      val index = target?.removePrefix("__expo_widgets_target_")?.toIntOrNull()
      if (target?.startsWith("__expo_widgets_target_") == true && index != null && index >= 1) {
        val url = routineStartUrl(context, index - 1)
          ?: "com.ztrength.app://?action=open-workouts"
        open(context, url)
        return
      }
    }
    super.onReceive(context, intent)
  }

  private fun routineStartUrl(context: Context, rowIndex: Int): String? {
    val prefs = context.getSharedPreferences("expo.modules.widgets", Context.MODE_PRIVATE)
    val raw = prefs.getString("__expo_widgets_LatestRoutines_props", null) ?: return null
    val props = runCatching { JSONObject(raw) }.getOrNull() ?: return null
    if (props.optString("state") != "ready") {
      return null
    }
    val routines = props.optJSONArray("routines") ?: return null
    val routine = routines.optJSONObject(rowIndex) ?: return null
    val templateId = routine.optString("templateId")
    if (templateId.isEmpty()) {
      return null
    }
    return Uri.parse("com.ztrength.app://?action=start-workout").buildUpon()
      .appendQueryParameter("templateId", templateId)
      .build().toString()
  }

  private fun open(context: Context, url: String) {
    context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))
      .setPackage(context.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
  }
}
`;
}

function dumbbellDrawable() {
  return `<?xml version="1.0" encoding="utf-8"?>
<!-- Generated by plugins/withWorkoutWidgets.js; workout widget dumbbell icon. -->
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#00000000"
        android:strokeColor="#FFFFFFFF"
        android:strokeWidth="2"
        android:strokeLineCap="round"
        android:strokeLineJoin="round"
        android:pathData="M6 7v10M18 7v10M3 9v6M21 9v6M6 12h12" />
</vector>
`;
}

function chevronDrawable() {
  return `<?xml version="1.0" encoding="utf-8"?>
<!-- Generated by plugins/withWorkoutWidgets.js; workout widget chevron icon. -->
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#00000000"
        android:strokeColor="#FFFFFFFF"
        android:strokeWidth="2"
        android:strokeLineCap="round"
        android:strokeLineJoin="round"
        android:pathData="m9 18 6-6-6-6" />
</vector>
`;
}

function keepDrawables() {
  return `<?xml version="1.0" encoding="utf-8"?>
<!-- Generated by plugins/withWorkoutWidgets.js; keeps drawables looked up by name from JS. -->
<resources xmlns:tools="http://schemas.android.com/tools" tools:keep="@drawable/workout_widget_dumbbell,@drawable/workout_widget_chevron" />
`;
}

function filesFor(androidPackage) {
  const packageDirectory = androidPackage.split('.').join('/');
  return {
    [`src/main/java/${packageDirectory}/WorkoutTodayProvider.kt`]: () =>
      workoutTodayProviderSource(androidPackage),
    [`src/main/java/${packageDirectory}/WeeklyWorkoutsProvider.kt`]: () =>
      weeklyWorkoutsProviderSource(androidPackage),
    [`src/main/java/${packageDirectory}/LatestRoutinesProvider.kt`]: () =>
      latestRoutinesProviderSource(androidPackage),
    'src/main/res/drawable/workout_widget_dumbbell.xml': dumbbellDrawable,
    'src/main/res/drawable/workout_widget_chevron.xml': chevronDrawable,
    'src/main/res/raw/workout_widget_keep.xml': keepDrawables,
  };
}

module.exports = function withWorkoutWidgets(config) {
  return withDangerousMod(config, [
    'android',
    (mod) => {
      for (const [file, render] of Object.entries(filesFor(mod.android.package))) {
        const target = path.join(mod.modRequest.platformProjectRoot, 'app', file);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, render());
      }

      return mod;
    },
  ]);
};

module.exports.workoutTodayProviderSource = workoutTodayProviderSource;
module.exports.weeklyWorkoutsProviderSource = weeklyWorkoutsProviderSource;
module.exports.latestRoutinesProviderSource = latestRoutinesProviderSource;
module.exports.dumbbellDrawable = dumbbellDrawable;
module.exports.chevronDrawable = chevronDrawable;
module.exports.keepDrawables = keepDrawables;
module.exports.filesFor = filesFor;
