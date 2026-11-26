package expo.modules.ongoingtimer

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject

/*
 * 고정 알림의 단계 전환(뽀모도로 집중↔휴식, 마지막 끝, 타이머 끝). 앱이 꺼져 있어도 그 시각에 알림이 바뀌도록
 * 목록을 저장해 두고 다음 전환에 시스템 알람을 하나 건다. 알람이 울리면 지난 전환의 내용으로 다시 그리고
 * 그다음 알람을 건다. 내용이 없는 전환(null)은 알림을 내린다. 앱이 다시 그리면(show) 목록을 통째로 바꾼다.
 */
object OngoingSteps {
  private const val PREFS = "ongoing_timer"
  private const val KEY = "steps"
  private const val REQUEST = 2

  fun replace(context: Context, steps: List<Map<String, Any?>>) {
    val arr = JSONArray()
    for (s in steps) {
      val at = (s["at"] as? Number)?.toLong() ?: continue
      @Suppress("UNCHECKED_CAST")
      val content = s["content"] as? Map<String, Any?>
      arr.put(
        JSONObject()
          .put("at", at)
          .put("content", content?.let { OngoingNotification.Content.from(it).toJson() } ?: JSONObject.NULL),
      )
    }
    save(context, arr)
    scheduleNext(context)
  }

  fun clear(context: Context) {
    save(context, JSONArray())
    alarm(context).cancel(pending(context))
  }

  // 알람이 울렸을 때: 지난 전환 중 마지막 것을 그리고 남은 것으로 다음 알람.
  fun fire(context: Context) {
    val arr = load(context)
    val now = System.currentTimeMillis()
    var last: JSONObject? = null
    val rest = JSONArray()
    for (i in 0 until arr.length()) {
      val s = arr.getJSONObject(i)
      if (s.getLong("at") <= now) last = s else rest.put(s)
    }
    save(context, rest)
    if (last != null) {
      if (last.isNull("content")) {
        clear(context)
        androidx.core.app.NotificationManagerCompat.from(context).cancel(OngoingNotification.ID)
        return
      }
      OngoingNotification.show(context, OngoingNotification.Content.fromJson(last.getJSONObject("content")))
    }
    scheduleNext(context)
  }

  private fun scheduleNext(context: Context) {
    val arr = load(context)
    val am = alarm(context)
    am.cancel(pending(context))
    if (arr.length() == 0) return
    var next = Long.MAX_VALUE
    for (i in 0 until arr.length()) next = minOf(next, arr.getJSONObject(i).getLong("at"))
    val pi = pending(context)
    // 정확한 알람 권한(30분 알림과 같은 SCHEDULE_EXACT_ALARM)이 있으면 정시, 없으면 Doze에서도 깨는 근사 알람.
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms()) {
      am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, pi)
    } else {
      am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, pi)
    }
  }

  private fun alarm(context: Context) = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager

  private fun pending(context: Context): PendingIntent = PendingIntent.getBroadcast(
    context, REQUEST, Intent(context, OngoingStepReceiver::class.java),
    PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
  )

  private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
  private fun load(context: Context) = JSONArray(prefs(context).getString(KEY, "[]"))
  private fun save(context: Context, arr: JSONArray) = prefs(context).edit().putString(KEY, arr.toString()).apply()
}

class OngoingStepReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    OngoingSteps.fire(context)
  }
}
