import { MINUTE_MS } from '@/lib/localTime';
import { activeMs, cycleMs, openPause, pomodoroPhase, type Running } from './timerLogic';
import { clockText, KIND_LABEL } from './timerHome';

/*
 * 진행 중 고정 알림 내용(T8, timer-modes NOTIF·D12). 숫자는 시스템 크로노미터가 그린다(1초 갱신 없음).
 *   스톱워치: "TOEIC · 스톱워치"  + 지난 시간(위로 셈)
 *   타이머:   "TOEIC · 타이머"    + 남은 시간(아래로 셈)
 *   뽀모도로: "TOEIC · 뽀모도로", "집중 1/4바퀴" 또는 "휴식 2/4바퀴" + 그 단계 남은 시간
 *   일시정지: 크로노미터 없이 "일시정지 중 · 12:34", 버튼 [재개]
 * 버튼은 [일시정지]/[재개] 하나(D12). 정지는 앱에서 한다(알림창에는 정지 취소가 없어서).
 *
 * 단계 전환(steps): 앱이 꺼져 있어도 뽀모도로 단계·타이머 끝에 알림이 바뀌도록, 앞으로 올 전환 시각과 그때의 내용을
 * 함께 넘긴다. 네이티브 모듈이 시스템 알람으로 그 시각에 알림만 바꿔 그린다(크로노미터가 0을 지나 음수로 가지 않게).
 *   뽀모도로: 집중 끝 → 휴식, 휴식 끝 → 다음 바퀴 집중, 마지막 휴식 끝 → 알림을 내린다(끝 신호 알림이 따로 울림)
 *   타이머:   정한 끝 → 숫자 없이 "끝"(앱을 열면 끝 시트)
 * 일시정지 중에는 전환이 없다(재개하면 다시 계산).
 */

export type OngoingContent = {
  title: string;
  text: string;
  chronoBase: number | null; // 크로노미터 기준 시각(UTC ms). 위로 셀 때는 시작, 아래로 셀 때는 끝
  countDown: boolean;
  paused: boolean;
  ended?: boolean; // 타이머가 정한 끝에 닿음: 숫자·버튼 없이
};

export type OngoingStep = { at: number; content: OngoingContent | null }; // null = 알림을 내린다
export type Ongoing = OngoingContent & { steps: OngoingStep[] };

export function ongoingContent(r: Running, name: string, now: number): OngoingContent {
  const open = openPause(r);
  const at = open ? open.start_at : now;
  const { entry } = r;
  const title = `${name} · ${KIND_LABEL[entry.how as keyof typeof KIND_LABEL] ?? ''}`;
  const active = activeMs(entry, r.pauses, now);

  let text = '';
  let base: number;
  let countDown = false;
  let shownSec: number;
  if (entry.how === 'pomodoro' && r.pomodoro) {
    const ph = pomodoroPhase(r.pomodoro, active);
    text = `${ph.phase === 'break' ? '휴식' : '집중'} ${ph.round}/${r.pomodoro.rounds}바퀴`;
    base = now + ph.remainingMs;
    countDown = true;
    shownSec = Math.ceil(ph.remainingMs / 1000);
  } else if (entry.how === 'timer' && entry.planned_end_at !== null) {
    base = entry.planned_end_at;
    countDown = true;
    shownSec = Math.max(0, Math.ceil((entry.planned_end_at - at) / 1000));
  } else {
    base = now - active;
    shownSec = Math.floor(active / 1000);
  }

  if (open) {
    return { title, text: [text, `일시정지 중 · ${clockText(shownSec)}`].filter(Boolean).join(' · '), chronoBase: null, countDown, paused: true };
  }
  return { title, text, chronoBase: base, countDown, paused: false };
}

// 지금 내용 + 앞으로 올 전환들.
export function ongoingWithSteps(r: Running, name: string, now: number): Ongoing {
  const content = ongoingContent(r, name, now);
  if (content.paused) return { ...content, steps: [] };
  const { entry } = r;
  const steps: OngoingStep[] = [];
  if (entry.how === 'pomodoro' && r.pomodoro) {
    const c = r.pomodoro;
    const active = activeMs(entry, r.pauses, now);
    const focus = c.focus_min * MINUTE_MS;
    for (let i = 0; i < c.rounds; i++) {
      for (const offset of [i * cycleMs(c) + focus, (i + 1) * cycleMs(c)]) {
        if (offset <= active) continue;
        const at = now + (offset - active);
        if (offset >= c.rounds * cycleMs(c)) {
          steps.push({ at, content: null });
          continue;
        }
        // 전환 시각의 내용: 그 시각에 다시 계산한 것과 같다(멈춤이 없으므로 at - now만큼 흐른 것).
        steps.push({ at, content: ongoingContent(r, name, at) });
      }
    }
  } else if (entry.how === 'timer' && entry.planned_end_at !== null && entry.planned_end_at > now) {
    steps.push({
      at: entry.planned_end_at,
      content: { title: content.title, text: '끝', chronoBase: null, countDown: false, paused: false, ended: true },
    });
  }
  return { ...content, steps };
}
