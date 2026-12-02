import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, TouchableOpacity, View, type LayoutChangeEvent } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Text } from '@/components/ui/Text';
import PlanVsActual from '@/components/home/PlanVsActual';
import {
  BUTTON_H,
  BUTTON_SIDE,
  catSpots,
  COLON_EM,
  DIGIT_EM,
  labelLine,
  lastDigitShift,
  numWidth,
  roomLayout,
  SIDE,
  type RoomLayout,
} from '@/components/home/roomLayout';
import { deviceTz, localParts } from '@/lib/localTime';
import { getSetting } from '@/db/records';
import { STUDY_NAME, type Db } from '@/db/types';
import { getItem } from '@/record/items';
import { HOME_BARS_KEY } from '@/record/planVsActual';
import { dayBounds, loadTimelineEntries, msIn, studySpans } from '@/record/timeline';
import {
  clockSpeech,
  clockText,
  forgotHours,
  hmsText,
  homeDate,
  idleState,
  isTimerStudy,
  nextPingSeconds,
  phaseKey,
  runningInput,
  sessionLine,
  sessionStudy,
  STOP_LINE_MS,
  stopLine,
  studyLine,
  timerView,
  todayStudy,
  type BottomLine,
  type IdleState,
  type TodayStudy,
} from '@/record/timerHome';
import {
  cancelStop,
  clearAutoStopped,
  moveAutoStopEnd,
  pauseTimer,
  readAfterTimer,
  readAutoStopped,
  readRunning,
  resumeTimer,
  stopTimer,
  type AutoStopped,
  type Running,
  type Stopped,
} from '@/record/timerLogic';
import { afterTimerChange, getRuntime, settleTimerNow } from '@/runtime/appRuntime';
import { readPause, readQuiet } from '@/scheduler/scheduler';
import { useAppStore } from '@/store/appStore';
import { syncOngoing } from '@/notifications/ongoingTask';
import { makeStyles, useTheme } from '@/theme/theme';
import ForgotSheet, { when } from './ForgotSheet';
import { MAX_SCALE } from './sheetStyle';
import { catBox } from '@/components/home/catPose';
import TimerStartSheet from './TimerStartSheet';

// 주아 글꼴 위 800 / 아래 200(1000 기준). 줄 높이 = 글자 크기면 숫자 아래 끝(기준선)은 위에서 0.8.
const JUA_ASCENT = 0.8;
const ROOM = { light: require('@/assets/room/room-light.jpg'), dark: require('@/assets/room/room-dark.jpg') };
const DESK = require('@/assets/room/desk-light.png'); // 밤 책상은 아직 없다(밝은 가구 먼저, README)
const STEP = require('@/assets/room/wall-step-light.png'); // 벽 발판(4.1, 2026-11-30). 밤 그림은 아직 없다
const CAT = {
  sit_watch: require('@/assets/cat/calico_sit_watch.png'),
  loaf: require('@/assets/cat/calico_loaf.png'),
  sleep: require('@/assets/cat/calico_sleep.png'),
};

// "계속"을 누른 세션은 앱이 살아 있는 동안 다시 묻지 않는다(D11).
const forgotAsked = new Set<string>();

// 24시간 자동 정지 알림(2026-11-30): 앱을 다시 열어 홈에 오면 한 번 보인다.
type AutoNote = { s: AutoStopped; start: number; tz: string; name: string };

async function loadAutoNote(db: Db): Promise<AutoNote | null> {
  const s = await readAutoStopped(db);
  if (!s) return null;
  const e = await db.first<{ start_at: number; end_at: number | null; tz: string; item_id: string }>(
    'SELECT start_at, end_at, tz, item_id FROM entry WHERE id = ? AND deleted = 0',
    [s.entryId],
  );
  // 그사이 지워졌거나 끝이 바뀌었으면(다른 기기 등) 알릴 것이 없다.
  if (!e || e.end_at !== s.endAt) {
    await clearAutoStopped(db);
    return null;
  }
  return { s, start: e.start_at, tz: e.tz, name: (await getItem(db, e.item_id))?.name ?? STUDY_NAME };
}

// 정지 뒤 5초 줄(J6): 1줄 "TOEIC 00:42:10 기록 · 정지 취소", 2줄 정지한 순간의 바닥 줄, 3줄 "30분 알림 다시 켬"
type StopNote = { stopped: Stopped; text: string; study: BottomLine | null; pingsBack: boolean };

/*
 * 오늘 타이머 공부·휴식 캐시(CEO 4 S7 성능, eng 6 정정 4·6). DB는 앱을 열 때·타이머를 바꿀 때·현지 자정에만 읽고,
 * 진행 중 세션은 1초마다 메모리에서 더한다. base는 진행 중 세션을 뺀 오늘 합이라 두 번 더하지 않는다.
 */
type Today = {
  date: string;
  day: [number, number];
  base: TodayStudy;
  runningId: string | null;
  runningCounts: boolean; // 진행 중 세션이 타이머 공부인지(옛 자료의 다른 root는 넣지 않음)
};

/*
 * 홈 = 고양이 방(visual 4.1·4.3c·4.3f, 시안 room/home-desk.html). 방 그림이 화면 전체 배경이고,
 * 큰 숫자와 고양이는 책상 위, 줄 묶음과 네모 두 버튼은 바닥 아래쪽(J13).
 *   평소:    라벨 "다음 30분 기록 알림까지", 숫자 = 다음 알림까지, [시작] [정지(꺼짐)](J14), 줄 = 오늘 지금까지 막대
 *   진행 중: 라벨 CEO 4 표, 숫자 = 이번 집중(시:분:초), [일시정지] [정지], 줄 = "이번 TOEIC …    타이머 공부 …"(J16)
 *   휴식 중: 숫자 = 멈춘 이번 집중, 70%(J15·J17), 줄 오른쪽 = "휴식 …", [다시 집중할게요] [정지](J5)
 * [정지]는 확인 없이 바로 정지하고 5초 정지 줄(J6). 그 동안은 막대 자리에 보인다.
 */
export default function TimerHome({ showBars }: { showBars: boolean }) {
  const styles = useStyles();
  const t = useTheme();
  const blockVersion = useAppStore((s) => s.blockVersion);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [running, setRunning] = useState<Running | null>(null);
  const [name, setName] = useState(STUDY_NAME);
  const [idle, setIdle] = useState<IdleState>({ label: '다음 30분 기록 알림까지', sleeping: false });
  const [now, setNow] = useState(() => Date.now());
  const [starting, setStarting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<StopNote | null>(null);
  const [forgot, setForgot] = useState<number | null>(null);
  const [auto, setAuto] = useState<AutoNote | null>(null);
  const [barsOn, setBarsOn] = useState(true);
  // null = 불러오는 중(그리지 않음, D32), 'failed' = 그 줄만 "불러오지 못했어요 · 다시 시도"(D30)
  const [today, setToday] = useState<Today | 'failed' | null>(null);
  const endAsked = useRef<string | null>(null);

  const load = useCallback(() => {
    const db = getRuntime().db;
    getSetting<boolean>(db, HOME_BARS_KEY)
      .then((v) => setBarsOn(v !== false))
      .catch(() => setBarsOn(true));
    readRunning(db)
      .then(async (r) => {
        setRunning(r);
        loadToday(db, r)
          .then(setToday)
          .catch((e) => {
            console.warn('today study load failed', e);
            setToday('failed');
          });
        if (!r) {
          setForgot(null);
          loadAutoNote(db)
            .then(setAuto)
            .catch((e) => console.warn('auto stop note failed', e));
          const [quiet, pause] = await Promise.all([readQuiet(db), readPause(db)]);
          setIdle(idleState({ now: Date.now(), tz: deviceTz(), quiet, pause }));
          return;
        }
        setName((await getItem(db, r.entry.item_id))?.name ?? STUDY_NAME);
        const h = forgotHours(r, Date.now());
        setForgot(h !== null && !forgotAsked.has(r.entry.id) ? h : null);
      })
      .catch((e) => console.warn('timer load failed', e));
  }, []);

  useEffect(load, [load, blockVersion]);
  useFocusEffect(useCallback(load, [load]));

  // 숫자는 1초마다. 평소 라벨(방해금지 시작·끝)은 30분 경계마다, 오늘 합계는 현지 자정에 다시 읽는다.
  const dateRef = useRef(localParts(new Date(), deviceTz()).date);
  useEffect(() => {
    const tick = setInterval(() => {
      const n = Date.now();
      setNow(n);
      const date = localParts(new Date(n), deviceTz()).date;
      if (date !== dateRef.current) {
        dateRef.current = date;
        load();
      } else if (Math.floor(n / 1000) % 1800 === 0) load();
    }, 1000);
    return () => clearInterval(tick);
  }, [load]);

  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), STOP_LINE_MS);
    return () => clearTimeout(timer);
  }, [note]);

  const view = running ? timerView(running, name, now) : null;

  // 앱이 열려 있는 동안 끝에 닿으면 정리에 맡긴다(타이머는 끝 시트, 30분 넘게 지났거나 뽀모도로면 끝냄).
  // 시트를 여기서 직접 열면 앱 열 때 정리와 순서가 엇갈려 이미 끝난 세션의 시트가 남는다.
  useEffect(() => {
    if (!running || !view?.ended || view.paused || endAsked.current === running.entry.id) return;
    endAsked.current = running.entry.id;
    void settleTimerNow().then(load);
  }, [running, view?.ended, view?.paused, load]);

  // 뽀모도로 단계가 바뀌면 고정 알림도 새 단계로 다시 그린다(T8). 라벨의 "18분 남음"이 아니라 단계·바퀴로 본다(eng 6).
  const stageKey = view && running?.entry.how === 'pomodoro' ? phaseKey(view) : null;
  useEffect(() => {
    if (stageKey) void syncOngoing(getRuntime().db);
  }, [stageKey]);

  // 버튼 잠금은 DB 쓰기 동안만. 알림 재계산(몇 초)은 기다리지 않는다: 기다리면 그사이 [정지 취소]가 막힌다.
  // 재계산은 겹치면 끝난 뒤 한 번 더 돌아(singleFlight) 마지막 상태로 맞춰진다.
  const act = async (fn: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
      void afterTimerChange();
    } catch (e) {
      console.warn('timer action failed', e);
    } finally {
      setBusy(false);
      load();
    }
  };

  // 정지 줄은 정지한 뒤 DB를 한 번 읽어 한 식으로 만든다(캐시 + 방금 세션을 섞지 않음, 정정 6).
  const stopAt = async (at?: number) => {
    const r = running;
    if (!r) return;
    const db = getRuntime().db;
    const n = Date.now();
    const stopped = await stopTimer(db, n, at);
    if (!stopped) return;
    const ended = { ...runningInput(r), end_at: stopped.endAt, pauses: r.pauses.filter((p) => p.start_at !== stopped.droppedPause) };
    const focusMs = msIn(studySpans(ended, n).focus);
    let study: StopNote['study'] = null;
    try {
      const td = await loadToday(db, null);
      study = studyLine(td.base, r.entry.start_at < td.day[0]);
    } catch (e) {
      console.warn('stop line total failed', e);
    }
    setNote({ stopped, text: stopLine(name, focusMs), study, pingsBack: (await readAfterTimer(db)) === 'on' });
  };

  const undoStop = (s: Stopped) =>
    act(async () => {
      setNote(null);
      await cancelStop(getRuntime().db, s, Date.now());
    });

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (!size || size.w !== width || size.h !== height) setSize({ w: width, h: height });
  };

  const L = size ? roomLayout(size.w, size.h) : null;
  const bigText = view ? hmsText(view.seconds) : clockText(nextPingSeconds(now, deviceTz()));
  const label = view ? view.label : idle.label;
  const speech = view ? view.speech : `${idle.label}, ${clockSpeech(nextPingSeconds(now, deviceTz()))}`;
  const pose: keyof typeof CAT = view ? (view.resting ? 'sleep' : 'loaf') : idle.sleeping ? 'sleep' : 'sit_watch';

  // 바닥 줄(J16): 오늘 합(진행 중 세션 뺀 것) + 진행 중 세션(메모리).
  let line: BottomLine | null = null;
  if (view && running && today && today !== 'failed') {
    let sum = today.base;
    if (today.runningId === running.entry.id && today.runningCounts) {
      const s = sessionStudy(runningInput(running), now, today.day);
      sum = { focusMs: sum.focusMs + s.focusMs, restMs: sum.restMs + s.restMs };
    }
    line = sessionLine(view.name, view.focusMs, sum, view.resting, running.entry.start_at < today.day[0]);
  }

  return (
    <View style={styles.fill} onLayout={onLayout}>
      {L && (
        <>
          <Image source={t.dark ? ROOM.dark : ROOM.light} style={[styles.abs, L.room]} resizeMode='cover' />
          {/* 낮 바탕 35% 밝게(visual 6절, 2026-12-02): room-light-v2.jpg가 오기 전까지 흰 덮개로 대신한다 */}
          {!t.dark && <View style={[styles.abs, L.room, styles.lighten]} />}
          <Text style={[styles.date, { left: 22 * L.k }]} maxFontSizeMultiplier={MAX_SCALE}>
            {homeDate(now, deviceTz())}
          </Text>
          {L.steps.map((st, i) => (
            <Image
              key={i}
              source={STEP}
              style={[styles.abs, { left: st.left, top: st.top, width: st.width, height: st.height }]}
            />
          ))}
          <Image source={DESK} style={[styles.abs, L.desk]} />
          <BigNumber L={L} text={bigText} label={label} name={view?.name} speech={speech} dim={!!view?.resting} />
          {(() => {
            // 포즈표(5.2)의 크기·기준점으로 책상 위 자리에 놓는다.
            const at = catSpots(L, bigText).desk!;
            const c = catBox(pose, at.x, at.y, L.k);
            return (
              <Image
                source={CAT[pose]}
                style={[styles.abs, { left: c.left, top: c.top, width: c.width, height: c.height }]}
                accessibilityIgnoresInvertColors
              />
            );
          })()}

          {/* 줄 묶음: 아래 끝 = 버튼 위 16, 위로 쌓인다(J13) */}
          <View style={[styles.lines, { bottom: size!.h - L.linesBottom }]}>
            {view && running ? (
              today === 'failed' ? (
                <TouchableOpacity onPress={load} accessibilityRole='button' accessibilityLabel='불러오지 못했어요, 다시 시도'>
                  <Text style={styles.lineText} maxFontSizeMultiplier={MAX_SCALE}>
                    불러오지 못했어요 · 다시 시도
                  </Text>
                </TouchableOpacity>
              ) : (
                line && <SideLine line={line} />
              )
            ) : note ? (
              <View accessibilityLiveRegion='polite'>
                <View style={styles.noteRow}>
                  <Text style={styles.lineText} maxFontSizeMultiplier={MAX_SCALE}>
                    {note.text} ·{' '}
                  </Text>
                  <TouchableOpacity onPress={() => undoStop(note.stopped)} accessibilityLabel='정지 취소' hitSlop={12}>
                    <Text style={[styles.lineText, styles.link]} maxFontSizeMultiplier={MAX_SCALE}>
                      정지 취소
                    </Text>
                  </TouchableOpacity>
                </View>
                {note.study && <SideLine line={note.study} />}
                {note.pingsBack && (
                  <Text style={styles.noteSmall} maxFontSizeMultiplier={MAX_SCALE}>
                    30분 알림 다시 켬
                  </Text>
                )}
              </View>
            ) : (
              showBars && barsOn && <PlanVsActual />
            )}
          </View>

          {/* 네모 두 버튼: 자리는 늘 같고 왼쪽 말만 바뀐다(J13·J14) */}
          <View style={[styles.buttons, { top: L.buttonTop }]}>
            {view && running ? (
              <>
                {view.paused ? (
                  <Btn fill label='다시 집중할게요' onPress={() => act(() => resumeTimer(getRuntime().db, Date.now()))} />
                ) : (
                  <Btn fill label='일시정지' onPress={() => act(() => pauseTimer(getRuntime().db, Date.now()))} />
                )}
                <Btn label='정지' onPress={() => act(() => stopAt())} />
              </>
            ) : (
              <>
                <Btn fill label='시작' a11y='타이머 시작' onPress={() => setStarting(true)} />
                <Btn label='정지' disabled onPress={() => undefined} />
              </>
            )}
          </View>

          {view && running && forgot !== null && (
            <ForgotSheet
              title={`${forgot}시간째 진행 중, 끝난 시각을 고칠까요?`}
              start={running.entry.start_at}
              tz={running.entry.tz}
              keepLabel='계속'
              saveLabel='이 시각에 정지'
              onKeep={() => {
                forgotAsked.add(running.entry.id);
                setForgot(null);
              }}
              onStopAt={async (at) => {
                forgotAsked.add(running.entry.id);
                setForgot(null);
                await act(() => stopAt(at));
              }}
            />
          )}
          {!running && auto && !starting && (
            <ForgotSheet
              title={
                auto.s.paused
                  ? `${auto.name} · 하루 넘게 일시정지해서 멈춘 ${when(auto.s.endAt, auto.tz)}에 정지했어요`
                  : `${auto.name} · 24시간이 넘어 ${when(auto.s.endAt, auto.tz)}에 자동으로 정지했어요. 끝난 시각을 고칠까요?`
              }
              start={auto.start}
              tz={auto.tz}
              maxAt={auto.s.endAt}
              keepLabel={auto.s.paused ? '확인' : '그대로 두기'}
              saveLabel='이 시각으로 고치기'
              editable={!auto.s.paused}
              onKeep={() => {
                setAuto(null);
                void clearAutoStopped(getRuntime().db).catch((e) => console.warn('auto stop clear failed', e));
              }}
              onStopAt={async (at) => {
                await moveAutoStopEnd(getRuntime().db, auto.s, at, Date.now());
                setAuto(null);
                useAppStore.getState().bumpBlocks();
              }}
            />
          )}
          {!running && <TimerStartSheet visible={starting} onClose={() => setStarting(false)} />}
        </>
      )}
    </View>
  );
}

// 오늘 [0시, 다음 0시)의 타이머 공부·휴식. running이 있으면 그 세션은 뺀 합(화면이 메모리로 더함).
async function loadToday(db: Db, r: Running | null): Promise<Today> {
  const tz = deviceTz();
  const nowMs = Date.now();
  const date = localParts(new Date(nowMs), tz).date;
  const day = dayBounds(date, tz);
  const entries = await loadTimelineEntries(db, day[0], day[1]);
  const mine = r ? entries.find((e) => e.id === r.entry.id) : undefined;
  return {
    date,
    day,
    base: todayStudy(entries, nowMs, day, r?.entry.id),
    runningId: r?.entry.id ?? null,
    runningCounts: mine ? isTimerStudy(mine) : false,
  };
}

/*
 * 큰 숫자(G4·G5·G7·J1·J7): 자리마다 같은 폭 칸에 가운데 맞춤, 콜론도 고정 칸. 칸 아래 끝 = 책상 윗면.
 * 끝 숫자만 칸 오른쪽으로 절반쯤 옮기고, 라벨은 고정선에 오른쪽 끝을 맞춰 매초 움직이지 않는다.
 * 큰 숫자는 폰 글자 크기를 따르지 않는다(8칸이 1.3배면 화면 밖, J7). 휴식 중에는 같은 색 70%(J17, 애니메이션 없음).
 */
function BigNumber(p: { L: RoomLayout; text: string; label: string; name?: string; speech: string; dim: boolean }) {
  const styles = useStyles();
  const { num } = p.L;
  const chars = [...p.text];
  const line = labelLine(p.text, num);
  // 라벨은 한 줄, 오른쪽 끝 = 고정선, 왼쪽 끝은 화면 여백 26을 넘지 않는다(J3).
  const boxLeft = p.L.numRight - numWidth(p.text, num);
  const labelWidth = Math.max(0, boxLeft + line - SIDE * p.L.k);
  return (
    <View
      style={[styles.abs, { left: p.L.numRight - numWidth(p.text, num), top: p.L.surfaceY - JUA_ASCENT * num - 26 }]}
      accessible
      accessibilityLabel={p.speech}
    >
      <LabelLine label={p.label} name={p.name} right={line} width={labelWidth} />
      <View style={[styles.numRow, { marginTop: 26, height: num, opacity: p.dim ? 0.7 : 1 }]}>
        {chars.map((ch, i) => (
          <Text
            key={i}
            style={[
              styles.num,
              {
                fontSize: num,
                lineHeight: num,
                width: (ch === ':' ? COLON_EM : DIGIT_EM) * num,
                // 늘 배열을 준다: undefined로 바뀌면 안드로이드 렌더러가 null transform에서 멈춘다.
                transform: [{ translateX: i === chars.length - 1 ? lastDigitShift(ch, num) : 0 }],
              },
            ]}
            allowFontScaling={false}
          >
            {ch}
          </Text>
        ))}
      </View>
    </View>
  );
}

// 네모 버튼(J13): 가로를 반씩, 높이 52, 모서리 12, 글자 18. 꺼진 버튼은 같은 모양 38% 흐림(J14).
/*
 * 라벨 한 줄(J3): 넘치면 항목 이름 끝만 "…"으로 줄이고 상태·방식·바퀴·남은 시간·멈춘 시간은 늘 보인다.
 *   [앞 글자][이름(줄어듦)][뒤 글자]   ← 오른쪽 맞춤, 폭 = 고정선 − 화면 여백
 * 이름이 라벨에 없으면(대기 라벨) 통째로 한 줄.
 */
function LabelLine(p: { label: string; name?: string; right: number; width: number }) {
  const styles = useStyles();
  const at = p.name ? p.label.indexOf(p.name) : -1;
  const box = { position: 'absolute' as const, top: 0, left: p.right - p.width, width: p.width };
  if (at < 0 || !p.name) {
    return (
      <Text style={[styles.label, box, { textAlign: 'right' }]} numberOfLines={1} maxFontSizeMultiplier={MAX_SCALE}>
        {p.label}
      </Text>
    );
  }
  const before = p.label.slice(0, at);
  const after = p.label.slice(at + p.name.length);
  return (
    <View style={[box, styles.labelRow]}>
      {before !== '' && (
        <Text style={[styles.label, styles.noShrink]} numberOfLines={1} maxFontSizeMultiplier={MAX_SCALE}>
          {before}
        </Text>
      )}
      <Text style={[styles.label, styles.shrink]} numberOfLines={1} maxFontSizeMultiplier={MAX_SCALE}>
        {p.name}
      </Text>
      {after !== '' && (
        <Text style={[styles.label, styles.noShrink]} numberOfLines={1} maxFontSizeMultiplier={MAX_SCALE}>
          {after}
        </Text>
      )}
    </View>
  );
}

/*
 * 바닥 줄 한 줄(J16): 왼쪽 끝 [앞][이름][뒤], 오른쪽 끝 합계. 두 글자가 만나면 왼쪽 이름만 "…"(J3).
 */
function SideLine({ line }: { line: BottomLine }) {
  const styles = useStyles();
  return (
    <View style={styles.sideRow} accessible accessibilityLabel={line.speech}>
      <View style={styles.sideLeft}>
        <Text style={[styles.lineText, line.name ? styles.noShrink : styles.shrink]} numberOfLines={1} maxFontSizeMultiplier={MAX_SCALE}>
          {line.before}
        </Text>
        {line.name !== '' && (
          <Text style={[styles.lineText, styles.shrink]} numberOfLines={1} maxFontSizeMultiplier={MAX_SCALE}>
            {line.name}
          </Text>
        )}
        {line.after !== '' && (
          <Text style={[styles.lineText, styles.noShrink]} numberOfLines={1} maxFontSizeMultiplier={MAX_SCALE}>
            {line.after}
          </Text>
        )}
      </View>
      <Text style={[styles.lineText, styles.noShrink, styles.sideRight]} numberOfLines={1} maxFontSizeMultiplier={MAX_SCALE}>
        {line.right}
      </Text>
    </View>
  );
}

function Btn(p: { label: string; onPress: () => void; fill?: boolean; disabled?: boolean; a11y?: string }) {
  const styles = useStyles();
  return (
    <TouchableOpacity
      style={[styles.btn, p.fill ? styles.btnFill : styles.btnLine, p.disabled && styles.btnOff]}
      onPress={p.onPress}
      disabled={p.disabled}
      accessibilityRole='button'
      accessibilityLabel={p.a11y ?? p.label}
      accessibilityState={{ disabled: !!p.disabled }}
    >
      <Text style={[styles.btnText, p.fill && styles.btnTextFill]} maxFontSizeMultiplier={MAX_SCALE} numberOfLines={1}>
        {p.label}
      </Text>
    </TouchableOpacity>
  );
}

const useStyles = makeStyles((t) =>
  StyleSheet.create({
    fill: { flex: 1, overflow: 'hidden', backgroundColor: t.floor },
    abs: { position: 'absolute' },
    date: { position: 'absolute', top: 16, color: t.sub, fontSize: 14, lineHeight: 20 },
    label: { color: t.sub, fontSize: 14, lineHeight: 20 },
    labelRow: { flexDirection: 'row', justifyContent: 'flex-end' },
    shrink: { flexShrink: 1 },
    noShrink: { flexShrink: 0 },
    numRow: { flexDirection: 'row', alignItems: 'flex-end' },
    num: { color: t.text, textAlign: 'center', includeFontPadding: false },
    lines: { position: 'absolute', left: 26, right: 26 },
    lineText: { color: t.text, fontSize: 14, lineHeight: 20 },
    sideRow: { flexDirection: 'row', alignItems: 'center' },
    sideLeft: { flexDirection: 'row', flexShrink: 1, flexGrow: 1 },
    sideRight: { marginLeft: 12 },
    lighten: { backgroundColor: 'rgba(255,255,255,0.35)' },
    noteRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
    noteSmall: { color: t.text, fontSize: 13, lineHeight: 18 },
    link: { textDecorationLine: 'underline' },
    buttons: { position: 'absolute', left: BUTTON_SIDE, right: BUTTON_SIDE, flexDirection: 'row', gap: 10 },
    btn: { flex: 1, height: BUTTON_H, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
    btnFill: { backgroundColor: t.acc },
    btnLine: { borderWidth: 1.5, borderColor: t.floorBorder },
    btnOff: { opacity: 0.38 },
    btnText: { color: t.text, fontSize: 18 },
    btnTextFill: { color: t.onAcc },
  }),
);
