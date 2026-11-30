import { localParts, MINUTE_MS } from '@/lib/localTime';
import { activeMs, cycleMs, openPause, type Running } from './timerLogic';
import { KIND_LABEL, timerView } from './timerHome';

/*
 * 진행 중 고정 알림 내용(T8, CEO 4 S6·S8, 디자인 리뷰 5 J10·J11). 숫자는 시스템 크로노미터가 위로 센다(1초 갱신 없음).
 * 홈과 같은 숫자: 진행 중에는 이번 집중, 일시정지·뽀모도로 휴식 중에는 이번 휴식(timerView 하나에서 냄).
 *   스톱워치:      "TOEIC · 스톱워치"                       (줄 없음)
 *   타이머:        "TOEIC · 타이머"     "15:45에 끝"
 *   뽀모도로 집중: "TOEIC · 뽀모도로"   "2/4바퀴 · 15:45까지"
 *   뽀모도로 휴식: "휴식 중 · TOEIC"    "2/4바퀴 · 15:50까지"
 *   일시정지:      "휴식 중 · TOEIC"    "42분에서 멈춤"           버튼 [다시 집중할게요]
 * 아래 줄은 변하지 않는 끝 시각(24시간제, J10)이라 단계 전환 때만 다시 그린다(S8).
 * 정한 끝이 지났으면 숫자·버튼 없이 "끝"(끝 시트를 기다리는 중, eng 6 정정 2).
 *
 * 단계 전환(steps): 앱이 꺼져 있어도 뽀모도로 단계·타이머 끝에 알림이 바뀌도록, 앞으로 올 전환 시각과 그때의 내용을
 * 함께 넘긴다. 네이티브 모듈이 시스템 알람으로 그 시각에 알림만 바꿔 그린다.
 *   뽀모도로: 집중 끝 → 휴식, 휴식 끝 → 다음 바퀴 집중, 마지막 휴식 끝 → 알림을 내린다(끝 신호 알림이 따로 울림)
 *   타이머:   정한 끝 → 숫자 없이 "끝"(앱을 열면 끝 시트)
 * 일시정지 중에는 전환이 없다(재개하면 다시 계산).
 */

export type OngoingContent = {
  title: string;
  text: string;
  chronoBase: number | null; // 크로노미터 기준 시각(UTC ms). 늘 위로 센다
  countDown: boolean;
  paused: boolean;
  ended?: boolean; // 정한 끝에 닿음: 숫자·버튼 없이
  actionLabel: string; // 버튼 글자(J11)
};

export type OngoingStep = { at: number; content: OngoingContent | null }; // null = 알림을 내린다
export type Ongoing = OngoingContent & { steps: OngoingStep[] };

const PAUSE_LABEL = '일시정지';
export const RESUME_LABEL = '다시 집중할게요';

// 24시간제 "15:45"(J10, 폰 설정과 상관없음).
function clock(at: number, tz: string): string {
  const m = localParts(new Date(at), tz).minuteOfDay;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export function ongoingContent(r: Running, name: string, now: number): OngoingContent {
  const { entry } = r;
  const v = timerView(r, name, now);
  const kind = KIND_LABEL[entry.how as keyof typeof KIND_LABEL] ?? '';
  const workTitle = `${name} · ${kind}`;
  const restTitle = `휴식 중 · ${name}`;
  const rounds = r.pomodoro ? `${v.round}/${r.pomodoro.rounds}바퀴` : '';

  if (v.ended) {
    return { title: workTitle, text: '끝', chronoBase: null, countDown: false, paused: false, ended: true, actionLabel: PAUSE_LABEL };
  }
  if (v.paused) {
    return {
      title: restTitle,
      text: `${Math.floor(v.focusMs / MINUTE_MS)}분에서 멈춤`,
      chronoBase: v.restStart,
      countDown: false,
      paused: true,
      actionLabel: RESUME_LABEL,
    };
  }
  if (v.phase === 'break') {
    return {
      title: restTitle,
      text: `${rounds} · ${clock(v.phaseEnd!, entry.tz)}까지`,
      chronoBase: v.restStart,
      countDown: false,
      paused: false,
      actionLabel: PAUSE_LABEL,
    };
  }
  let text = '';
  if (entry.how === 'timer' && v.phaseEnd !== null) text = `${clock(v.phaseEnd, entry.tz)}에 끝`;
  else if (entry.how === 'pomodoro' && v.phaseEnd !== null) text = `${rounds} · ${clock(v.phaseEnd, entry.tz)}까지`;
  return { title: workTitle, text, chronoBase: now - v.focusMs, countDown: false, paused: false, actionLabel: PAUSE_LABEL };
}

// 지금 내용 + 앞으로 올 전환들.
export function ongoingWithSteps(r: Running, name: string, now: number): Ongoing {
  const content = ongoingContent(r, name, now);
  if (content.paused || content.ended || openPause(r)) return { ...content, steps: [] };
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
    steps.push({ at: entry.planned_end_at, content: ongoingContent(r, name, entry.planned_end_at) });
  }
  return { ...content, steps };
}
