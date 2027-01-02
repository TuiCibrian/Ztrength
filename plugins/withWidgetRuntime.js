const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const LOCALE_RESOURCES = [
  ['en-us', 'en'],
  ['es-es', 'es'],
  ['de-de', 'de'],
  ['fr-fr', 'fr'],
  ['it-it', 'it'],
  ['nl-nl', 'nl'],
  ['pl-pl', 'pl'],
  ['pt-br', 'pt-rBR'],
  ['ru-ru', 'ru'],
  ['tr-tr', 'tr'],
];

const WIDGET_STRINGS = [
  ['nutrition', 'nutritionName', 'nutritionDescription'],
  ['smart_camera', 'smartCameraName', 'smartCameraDescription'],
  ['activity_heatmap', 'activityHeatmapName', 'activityHeatmapDescription'],
  ['cycle', 'cycleName', 'cycleDescription'],
  ['water', 'waterName', 'waterDescription'],
  ['workout_today', 'todayName', 'todayDescription'],
  ['weekly_workouts', 'weeklyWorkoutsName', 'weeklyWorkoutsDescription'],
  ['latest_routines', 'latestRoutinesName', 'latestRoutinesDescription'],
];

const DAY_REFRESH_RECEIVER = '.WidgetDayRefreshReceiver';

function escapeAndroidString(value) {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/"/g, '\\"')
    .replace(/^([@?])/, '\\$1')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function pickerStrings(locale) {
  const root = path.dirname(require.resolve('../package.json'));
  const file = path.join(root, 'lang', 'locales', locale, 'widgets.json');
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const picker = data?.widgets?.picker;
  if (!picker) {
    throw new Error(`withWidgetRuntime: missing widgets.picker strings in ${locale}`);
  }

  return picker;
}

function resourceXml(locale) {
  const picker = pickerStrings(locale);
  const lines = WIDGET_STRINGS.flatMap(([resource, nameKey, descriptionKey]) => {
    const name = picker[nameKey];
    const description = picker[descriptionKey];
    if (typeof name !== 'string' || !name || typeof description !== 'string' || !description) {
      throw new Error(`withWidgetRuntime: missing ${nameKey}/${descriptionKey} in ${locale}`);
    }

    return [
      `  <string name="${resource}_display_name">${escapeAndroidString(name)}</string>`,
      `  <string name="${resource}_description">${escapeAndroidString(description)}</string>`,
    ];
  });

  return `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n${lines.join('\n')}\n</resources>\n`;
}

function widgetRuntimeKotlinSource(androidPackage) {
  return `package ${androidPackage}

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import expo.modules.widgets.ExpoWidgetsAppWidgetProvider
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit

open class DayAwareWidgetProvider(widgetName: String) : ExpoWidgetsAppWidgetProvider(widgetName) {
  override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
    super.onUpdate(context, appWidgetManager, appWidgetIds)
    WidgetDayRefresh.schedule(context)
  }

  override fun onEnabled(context: Context) {
    super.onEnabled(context)
    WidgetDayRefresh.schedule(context)
  }

  override fun onDeleted(context: Context, appWidgetIds: IntArray) {
    super.onDeleted(context, appWidgetIds)
    WidgetDayRefresh.schedule(context, javaClass, appWidgetIds)
  }

  override fun onDisabled(context: Context) {
    super.onDisabled(context)
    WidgetDayRefresh.schedule(context)
  }
}

class WidgetDayRefreshReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val action = intent.action ?: return
    if (action == WidgetDayRefresh.ACTION_DAY_REFRESH ||
        action == Intent.ACTION_BOOT_COMPLETED ||
        action == Intent.ACTION_TIME_CHANGED ||
        action == Intent.ACTION_TIMEZONE_CHANGED) {
      WidgetDayRefresh.refresh(context.applicationContext)
    }
  }
}

object WidgetDayRefresh {
  const val ACTION_DAY_REFRESH = "${androidPackage}.action.WIDGET_DAY_REFRESH"
  private const val PREFERENCES_NAME = "expo.modules.widgets"
  private const val ALARM_REQUEST_CODE = 5507
  private const val REFRESH_DELAY_MS = 5_000L
  private const val REFRESH_WINDOW_MS = 2 * 60 * 1000L
  private const val WEEK_COUNT = 8
  private const val OPEN_WORKOUTS_URL = "com.ztrength.app://?action=open-workouts"
  private const val START_WORKOUT_URL = "com.ztrength.app://?action=start-workout"
  private val DAY_FORMAT: DateTimeFormatter = DateTimeFormatter.ISO_LOCAL_DATE

  private data class ManagedWidget(val name: String, val provider: Class<*>)

  private val managed = listOf(
    ManagedWidget("WorkoutToday", WorkoutTodayProvider::class.java),
    ManagedWidget("WeeklyWorkouts", WeeklyWorkoutsProvider::class.java),
    ManagedWidget("Water", WaterProvider::class.java)
  )

  fun schedule(context: Context, excludedProvider: Class<*>? = null, excludedIds: IntArray? = null) {
    val appContext = context.applicationContext
    val operation = pendingIntent(appContext)
    val alarmManager = appContext.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
    if (!hasAnyWidget(appContext, excludedProvider, excludedIds)) {
      alarmManager.cancel(operation)
      operation.cancel()
      return
    }

    alarmManager.setWindow(
      AlarmManager.RTC_WAKEUP,
      nextMidnightMillis(),
      REFRESH_WINDOW_MS,
      operation
    )
  }

  fun refresh(context: Context) {
    val appContext = context.applicationContext
    val today = LocalDate.now()
    val todayKey = today.format(DAY_FORMAT)
    val prefs = appContext.getSharedPreferences(PREFERENCES_NAME, Context.MODE_PRIVATE)
    val manager = AppWidgetManager.getInstance(appContext)

    for (widget in managed) {
      val ids = manager.getAppWidgetIds(ComponentName(appContext, widget.provider))
      if (ids.isEmpty()) {
        continue
      }

      val key = "__expo_widgets_\${widget.name}_props"
      val raw = prefs.getString(key, null) ?: continue
      val props = runCatching { JSONObject(raw) }.getOrNull() ?: continue
      val updated = when (widget.name) {
        "WorkoutToday" -> rollToday(props, todayKey)
        "WeeklyWorkouts" -> rollWeekly(props, today, todayKey)
        "Water" -> rollWater(props, todayKey)
        else -> null
      } ?: continue

      prefs.edit().putString(key, updated.toString()).commit()
      val update = Intent(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
        .setComponent(ComponentName(appContext, widget.provider))
        .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
      appContext.sendBroadcast(update)
    }

    schedule(appContext)
  }

  private fun hasAnyWidget(context: Context, excludedProvider: Class<*>?, excludedIds: IntArray?): Boolean {
    val manager = AppWidgetManager.getInstance(context)
    val excluded = excludedIds?.toSet() ?: emptySet()
    for (widget in managed) {
      val ids = manager.getAppWidgetIds(ComponentName(context, widget.provider))
      if (widget.provider == excludedProvider) {
        for (id in ids) {
          if (!excluded.contains(id)) {
            return true
          }
        }
      } else if (ids.isNotEmpty()) {
        return true
      }
    }

    return false
  }

  private fun pendingIntent(context: Context): PendingIntent {
    val intent = Intent(context, WidgetDayRefreshReceiver::class.java).setAction(ACTION_DAY_REFRESH)
    return PendingIntent.getBroadcast(
      context,
      ALARM_REQUEST_CODE,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
  }

  private fun nextMidnightMillis(): Long {
    val zone = ZoneId.systemDefault()
    val tomorrow = LocalDate.now(zone).plusDays(1)
    return tomorrow.atStartOfDay(zone).toInstant().toEpochMilli() + REFRESH_DELAY_MS
  }

  private fun rollToday(props: JSONObject, todayKey: String): JSONObject? {
    val state = props.optString("state")
    if (state != "ready" && state != "empty") {
      return null
    }

    val dayKey = props.optString("dayKey")
    if (dayKey.isEmpty() || dayKey == todayKey) {
      return null
    }

    val days = props.optJSONArray("days") ?: JSONArray()
    var matchIndex = -1
    var match: JSONObject? = null
    if (todayKey > dayKey) {
      for (index in 0 until days.length()) {
        val entry = days.optJSONObject(index) ?: continue
        if (entry.optString("dayKey") == todayKey) {
          matchIndex = index
          match = entry
          break
        }
      }
    }

    val updated = JSONObject(props.toString())
    if (match == null || matchIndex < 0) {
      updated.put("state", "expired")
      updated.put("workoutName", "")
      updated.put("templateId", "")
      updated.put("planId", "")
      updated.put("dayKey", "")
      updated.put("url", OPEN_WORKOUTS_URL)
      updated.put("days", JSONArray())
      return updated
    }

    val templateId = match.optString("templateId")
    val planId = match.optString("planId")
    val name = match.optString("name")
    val remaining = JSONArray()
    for (index in matchIndex + 1 until days.length()) {
      val entry = days.optJSONObject(index) ?: continue
      remaining.put(entry)
    }

    updated.put("dayKey", todayKey)
    updated.put("days", remaining)
    if (templateId.isNotEmpty()) {
      val url = match.optString("url").takeIf { it.isNotEmpty() } ?: startWorkoutUrl(templateId, planId)
      updated.put("state", "ready")
      updated.put("workoutName", name)
      updated.put("templateId", templateId)
      updated.put("planId", planId)
      updated.put("url", url)
    } else {
      updated.put("state", "empty")
      updated.put("workoutName", "")
      updated.put("templateId", "")
      updated.put("planId", "")
      updated.put("url", OPEN_WORKOUTS_URL)
    }

    return updated
  }

  private fun rollWeekly(props: JSONObject, today: LocalDate, todayKey: String): JSONObject? {
    if (props.optString("state") != "ready") {
      return null
    }

    val dayKey = props.optString("dayKey")
    if (dayKey.isEmpty() || dayKey == todayKey) {
      return null
    }

    val snapshotDate = runCatching { LocalDate.parse(dayKey, DAY_FORMAT) }.getOrNull() ?: return null
    val oldWeeksArray = props.optJSONArray("weeks")
    val weekStartsOn = resolveWeekStartsOn(props, oldWeeksArray) ?: return null
    val oldWeekStart = startOfWeek(snapshotDate, weekStartsOn)
    val newWeekStart = startOfWeek(today, weekStartsOn)
    val dayDifference = ChronoUnit.DAYS.between(oldWeekStart, newWeekStart)
    if (dayDifference <= 0) {
      return null
    }

    val weeksElapsed = (dayDifference / 7L).toInt()
    if (weeksElapsed <= 0) {
      return null
    }

    val oldWeeks = mutableListOf<JSONObject>()
    if (oldWeeksArray != null) {
      for (index in 0 until oldWeeksArray.length()) {
        oldWeeksArray.optJSONObject(index)?.let { oldWeeks.add(it) }
      }
    }

    val lastWeek = oldWeeks.lastOrNull()
    val lastWeekMet = lastWeek != null && lastWeek.optDouble("fraction", 0.0) >= 1.0
    val keepStreak = weeksElapsed == 1 && lastWeekMet
    val dropCount = minOf(weeksElapsed, oldWeeks.size)
    val newWeeks = JSONArray()
    for (index in dropCount until oldWeeks.size) {
      newWeeks.put(oldWeeks[index])
    }

    val missing = WEEK_COUNT - (oldWeeks.size - dropCount)
    val zone = ZoneId.systemDefault()
    for (offset in missing - 1 downTo 0) {
      val weekStartDate = newWeekStart.minusWeeks(offset.toLong())
      val weekStartMs = weekStartDate.atStartOfDay(zone).toInstant().toEpochMilli()
      newWeeks.put(
        JSONObject()
          .put("weekStart", weekStartMs)
          .put("count", 0)
          .put("fraction", 0.0)
      )
    }

    val updated = JSONObject(props.toString())
    updated.put("weeks", newWeeks)
    updated.put("dayKey", todayKey)
    if (!keepStreak) {
      val zeroLabel = props.optString("streakZeroLabel")
      if (zeroLabel.isNotEmpty()) {
        updated.put("streakLabel", zeroLabel)
      }
    }

    return updated
  }

  private fun rollWater(props: JSONObject, todayKey: String): JSONObject? {
    if (props.optString("state") != "ready") {
      return null
    }

    if (props.optString("dayKey") == todayKey) {
      return null
    }

    val updated = JSONObject(props.toString())
    updated.put("dayKey", todayKey)
    updated.put("drunkMl", 0)
    return updated
  }

  private fun resolveWeekStartsOn(props: JSONObject, weeks: JSONArray?): Int? {
    val explicit = props.optInt("weekStartsOn", -1)
    if (explicit in 0..6) {
      return explicit
    }

    if (weeks == null || weeks.length() == 0) {
      return null
    }

    val last = weeks.optJSONObject(weeks.length() - 1) ?: return null
    val weekStart = last.optLong("weekStart", 0L)
    if (weekStart <= 0L) {
      return null
    }

    val date = Instant.ofEpochMilli(weekStart).atZone(ZoneId.systemDefault()).toLocalDate()
    return date.dayOfWeek.value % 7
  }

  private fun startOfWeek(date: LocalDate, weekStartsOn: Int): LocalDate {
    val weekday = date.dayOfWeek.value % 7
    val delta = (weekday - weekStartsOn + 7) % 7
    return date.minusDays(delta.toLong())
  }

  private fun startWorkoutUrl(templateId: String, planId: String): String {
    val builder = Uri.parse(START_WORKOUT_URL).buildUpon()
      .appendQueryParameter("templateId", templateId)
    if (planId.isNotEmpty()) {
      builder.appendQueryParameter("planId", planId)
    }

    return builder.build().toString()
  }
}
`;
}

function receiverEntry(androidPackage) {
  return {
    $: {
      'android:name': DAY_REFRESH_RECEIVER,
      'android:exported': 'true',
    },
    'intent-filter': [
      {
        action: [
          { $: { 'android:name': `${androidPackage}.action.WIDGET_DAY_REFRESH` } },
          { $: { 'android:name': 'android.intent.action.BOOT_COMPLETED' } },
          { $: { 'android:name': 'android.intent.action.TIME_SET' } },
          { $: { 'android:name': 'android.intent.action.TIMEZONE_CHANGED' } },
        ],
      },
    ],
  };
}

function ensureReceiver(manifest, androidPackage) {
  const application = manifest?.manifest?.application?.[0];
  if (!application) {
    throw new Error('withWidgetRuntime: manifest has no application element');
  }

  const existing = Array.isArray(application.receiver) ? application.receiver : [];
  application.receiver = [
    ...existing.filter((receiver) => receiver?.$?.['android:name'] !== DAY_REFRESH_RECEIVER),
    receiverEntry(androidPackage),
  ];
  return manifest;
}

function filesFor(androidPackage) {
  const files = {
    [`src/main/java/${androidPackage.split('.').join('/')}/WidgetDayRefresh.kt`]: () =>
      widgetRuntimeKotlinSource(androidPackage),
  };
  for (const [locale, qualifier] of LOCALE_RESOURCES) {
    files[`src/main/res/values-${qualifier}/expo_widgets.xml`] = () => resourceXml(locale);
  }

  return files;
}

module.exports = function withWidgetRuntime(config) {
  config = withAndroidManifest(config, (mod) => {
    ensureReceiver(mod.modResults, mod.android.package);
    return mod;
  });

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

module.exports.LOCALE_RESOURCES = LOCALE_RESOURCES;
module.exports.WIDGET_STRINGS = WIDGET_STRINGS;
module.exports.DAY_REFRESH_RECEIVER = DAY_REFRESH_RECEIVER;
module.exports.escapeAndroidString = escapeAndroidString;
module.exports.resourceXml = resourceXml;
module.exports.widgetRuntimeKotlinSource = widgetRuntimeKotlinSource;
module.exports.receiverEntry = receiverEntry;
module.exports.ensureReceiver = ensureReceiver;
module.exports.filesFor = filesFor;
