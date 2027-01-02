package com.ztrength.app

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
