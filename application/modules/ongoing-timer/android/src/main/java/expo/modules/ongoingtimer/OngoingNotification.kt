package expo.modules.ongoingtimer

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import org.json.JSONObject

/*
 * 고정 알림 한 줄. 숫자는 시스템 크로노미터(setUsesChronometer, 남은 시간은 setChronometerCountDown)가 그려
 * 1초마다 알림을 바꾸지 않는다. 버튼은 [일시정지]/[다시 집중할게요] 하나(D12, J11). 글자는 JS가 actionLabel로 준다. 누르면 앱을 연다.
 * 안드로이드 14부터 사용자가 밀어 지울 수 있다(타이머는 계속 돈다).
 */
object OngoingNotification {
  const val CHANNEL = "ongoing_timer"
  const val ID = 3030
  const val ACTION_EXTRA = "action"

  data class Content(
    val title: String,
    val text: String,
    val chronoBase: Long?,
    val countDown: Boolean,
    val paused: Boolean,
    val ended: Boolean,
    val actionLabel: String,
  ) {
    fun toJson(): JSONObject = JSONObject()
      .put("title", title)
      .put("text", text)
      .put("chronoBase", chronoBase ?: JSONObject.NULL)
      .put("countDown", countDown)
      .put("paused", paused)
      .put("ended", ended)
      .put("actionLabel", actionLabel)

    companion object {
      fun from(o: Map<String, Any?>) = Content(
        title = o["title"] as? String ?: "",
        text = o["text"] as? String ?: "",
        chronoBase = (o["chronoBase"] as? Number)?.toLong(),
        countDown = o["countDown"] as? Boolean ?: false,
        paused = o["paused"] as? Boolean ?: false,
        ended = o["ended"] as? Boolean ?: false,
        actionLabel = o["actionLabel"] as? String ?: defaultLabel(o["paused"] as? Boolean ?: false),
      )

      fun fromJson(o: JSONObject) = Content(
        title = o.optString("title"),
        text = o.optString("text"),
        chronoBase = if (o.isNull("chronoBase")) null else o.getLong("chronoBase"),
        countDown = o.optBoolean("countDown"),
        paused = o.optBoolean("paused"),
        ended = o.optBoolean("ended"),
        actionLabel = o.optString("actionLabel").ifEmpty { defaultLabel(o.optBoolean("paused")) },
      )

      private fun defaultLabel(paused: Boolean) = if (paused) "다시 집중할게요" else "일시정지"
    }
  }

  private fun ensureChannel(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = context.getSystemService(NotificationManager::class.java)
    if (nm.getNotificationChannel(CHANNEL) != null) return
    val ch = NotificationChannel(CHANNEL, "진행 중 타이머", NotificationManager.IMPORTANCE_LOW).apply {
      setShowBadge(false)
      setSound(null, null)
      enableVibration(false)
    }
    nm.createNotificationChannel(ch)
  }

  private fun smallIcon(context: Context): Int {
    // expo-notifications 설정 플러그인이 만든 단색 실루엣. 없으면 앱 아이콘.
    val id = context.resources.getIdentifier("notification_icon", "drawable", context.packageName)
    return if (id != 0) id else context.applicationInfo.icon
  }

  fun show(context: Context, c: Content) {
    ensureChannel(context)
    val open = context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
      PendingIntent.getActivity(context, 0, it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }
    val action = if (c.paused) "resume" else "pause"
    val buttonIntent = Intent(context, OngoingActionReceiver::class.java).putExtra(ACTION_EXTRA, action)
    val button = PendingIntent.getBroadcast(
      context, 1, buttonIntent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
    val b = NotificationCompat.Builder(context, CHANNEL)
      .setSmallIcon(smallIcon(context))
      .setColor(Color.parseColor("#5A4030"))
      .setContentTitle(c.title)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
    if (!c.ended) b.addAction(0, c.actionLabel, button)
    if (c.text.isNotEmpty()) b.setContentText(c.text)
    if (open != null) b.setContentIntent(open)
    if (c.chronoBase != null) {
      b.setUsesChronometer(true).setShowWhen(true).setWhen(c.chronoBase)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) b.setChronometerCountDown(c.countDown)
    } else {
      b.setShowWhen(false)
    }
    try {
      NotificationManagerCompat.from(context).notify(ID, b.build())
    } catch (e: SecurityException) {
      // 알림 권한이 없으면 그리지 않는다(30분 알림과 같은 권한).
    }
  }

  fun hide(context: Context) {
    OngoingSteps.clear(context)
    NotificationManagerCompat.from(context).cancel(ID)
  }
}
