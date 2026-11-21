package expo.modules.ongoingtimer

import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// 진행 중 고정 알림(T8). JS(record/ongoing.ts)가 내용을 만들고 여기서는 그리기만 한다.
class OngoingTimerModule : Module() {
  private val context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("OngoingTimer")

    // opts.steps: 앞으로 올 단계 전환 [{at, content | null}]. 시스템 알람으로 그 시각에 알림만 바꿔 그린다.
    Function("show") { opts: Map<String, Any?> ->
      OngoingNotification.show(context, OngoingNotification.Content.from(opts))
      @Suppress("UNCHECKED_CAST")
      OngoingSteps.replace(context, (opts["steps"] as? List<Map<String, Any?>>) ?: emptyList())
    }

    Function("hide") {
      OngoingNotification.hide(context)
    }
  }
}
