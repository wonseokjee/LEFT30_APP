package expo.modules.ongoingtimer

import android.content.Intent
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.bridge.Arguments
import com.facebook.react.jstasks.HeadlessJsTaskConfig

class OngoingTaskService : HeadlessJsTaskService() {
  override fun getTaskConfig(intent: Intent?): HeadlessJsTaskConfig? {
    val action = intent?.getStringExtra(OngoingNotification.ACTION_EXTRA) ?: return null
    val data = Arguments.createMap().apply { putString("action", action) }
    // 앱이 앞에 떠 있어도 돈다(같은 JS에서 실행).
    return HeadlessJsTaskConfig(TASK, data, 20_000, true)
  }

  companion object {
    const val TASK = "Left30OngoingAction"
  }
}
