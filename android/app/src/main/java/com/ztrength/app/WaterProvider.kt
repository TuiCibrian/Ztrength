package com.ztrength.app

import android.content.Context
import android.content.Intent
import android.net.Uri
import expo.modules.widgets.ExpoWidgetsAppWidgetProvider
import org.json.JSONObject
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID

class WaterProvider : ExpoWidgetsAppWidgetProvider("Water") {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == "expo.modules.widgets.ACTION_WIDGET_INTERACTION" &&
        intent.getStringExtra("expo.modules.widgets.extra.SOURCE") == "Water") {
      when (intent.getStringExtra("expo.modules.widgets.extra.TARGET")) {
        "__expo_widgets_target_0" -> {
          openWater(context)
          return
        }
        "__expo_widgets_target_1" -> {
          addGlass(context.applicationContext)
          super.onReceive(context, intent)
          return
        }
      }
    }
    super.onReceive(context, intent)
  }

  private fun openWater(context: Context) {
    context.startActivity(Intent(Intent.ACTION_VIEW,
      Uri.parse("com.ztrength.app://?action=open-water"))
      .setPackage(context.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
  }

  private fun addGlass(context: Context) {
    val prefs = context.getSharedPreferences("expo.modules.widgets", Context.MODE_PRIVATE)
    val key = "__expo_widgets_Water_props"
    val raw = prefs.getString(key, null)
    val props = raw?.let { runCatching { JSONObject(it) }.getOrNull() }
    val storedGlass = props?.optDouble("glassMl", 0.0) ?: 0.0
    if (props == null || props.optString("state") != "ready" ||
        !storedGlass.isFinite() || storedGlass <= 0.0) {
      openWater(context)
      return
    }
    val now = System.currentTimeMillis()
    if (!enqueueTap(context, now)) {
      openWater(context)
      return
    }
    val dayKey = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date(now))
    val previous = if (props.optString("dayKey") == dayKey) props.optDouble("drunkMl", 0.0) else 0.0
    val base = if (previous.isFinite() && previous > 0.0) previous else 0.0
    props.put("dayKey", dayKey)
    props.put("drunkMl", base + storedGlass)
    prefs.edit().putString(key, props.toString()).commit()
  }

  private fun enqueueTap(context: Context, loggedAt: Long): Boolean {
    val directory = File(File(context.filesDir, "ExpoWidgets"), "water-taps")
    if (!directory.exists() && !directory.mkdirs()) {
      return false
    }
    val id = UUID.randomUUID().toString()
    val payload = JSONObject()
      .put("id", id)
      .put("loggedAt", loggedAt)
      .toString()
    val temporary = File(directory, "$id.tmp")
    val target = File(directory, "$id.json")
    return try {
      temporary.writeText(payload)
      if (temporary.renameTo(target)) {
        true
      } else {
        target.writeText(payload)
        temporary.delete()
        true
      }
    } catch (_: Exception) {
      temporary.delete()
      false
    }
  }
}
