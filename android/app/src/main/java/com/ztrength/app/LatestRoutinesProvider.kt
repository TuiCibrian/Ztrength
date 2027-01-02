package com.ztrength.app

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
