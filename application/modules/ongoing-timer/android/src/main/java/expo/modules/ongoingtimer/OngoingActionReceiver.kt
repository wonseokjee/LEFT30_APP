package expo.modules.ongoingtimer

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.facebook.react.HeadlessJsTaskService

// 알림 버튼 → 헤드리스 JS 작업(notifications/ongoingTask.ts). 앱이 꺼져 있어도 JS가 일시정지·재개를 저장한다.
class OngoingActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val action = intent.getStringExtra(OngoingNotification.ACTION_EXTRA) ?: return
    val service = Intent(context, OngoingTaskService::class.java).putExtra(OngoingNotification.ACTION_EXTRA, action)
    context.startService(service)
    HeadlessJsTaskService.acquireWakeLockNow(context)
  }
}
