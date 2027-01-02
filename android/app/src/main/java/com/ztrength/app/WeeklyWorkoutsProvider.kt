package com.ztrength.app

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
