import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Text } from '@/components/ui/Text';
import CatStrip from '@/components/home/CatStrip';
import { scrollYFor, TimelineBody, type Day } from '@/components/timetable/DayColumn';
import { deviceTz, localParts, MINUTE_MS } from '@/lib/localTime';
import { firstRecordDay, longDateLabel } from '@/record/history';
import { buildColumn, dayBounds, loadTimelineEntries, planLabel } from '@/record/timeline';
import { shiftDate } from '@/record/timetable';
import { planBlocksOn } from '@/record/todoLogic';
import { getRuntime } from '@/runtime/appRuntime';
import { useAppStore } from '@/store/appStore';
import { makeStyles } from '@/theme/theme';

/*
 * 그날 자세히(visual 4.3g K5, CEO 5 E1). 지난 기록의 날짜 줄·달력 칸에서 들어온다.
 *
 *   ‹ 지난 기록                ← 시간표 탭의 지난 기록으로(보던 탭·기간·스크롤 그대로, K13)
 *   ‹  11월 25일 (수)  ›       ← 하루씩, 첫 기록 날·오늘에서 흐림 + disabled. 좌우로 밀어도 넘어감
 *   [시간표 한 열]             ← 처음엔 그날 첫 기록으로, 날을 넘겨도 스크롤 자리 유지(한 ScrollView, eng 7)
 * 계획 상자는 오늘만(D27). 칸을 누르면 기록 시트(그저께 전 칸은 이어하기 없음, R40).
 */

const MAX_SCALE = 1.3;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SWIPE_DX = 60;

export default function DayScreen() {
  const styles = useStyles();
  const router = useRouter();
  const params = useLocalSearchParams<{ date?: string }>();
  const lastSaved = useAppStore((s) => s.lastSaved);
  const blockVersion = useAppStore((s) => s.blockVersion);
  const sheetOpen = useAppStore((s) => s.sheetSlot !== null);
  const tz = deviceTz();
  const [now, setNow] = useState(() => new Date());
  const today = localParts(now, tz).date;
  // undefined = 아직 모름. 알기 전에는 아래로 자르지 않는다(모르는 채로 오늘로 잘라 읽으면 다른 날이 그려짐).
  const [first, setFirst] = useState<string | null | undefined>(undefined);
  const [date, setDate] = useState(() => (params.date && DATE_RE.test(params.date) ? params.date : today));
  const [day, setDay] = useState<Day | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  const scrolled = useRef(false);

  // 범위(첫 기록 날 ~ 오늘)로 자른다. 잘못된 날짜 파라미터도 여기서 오늘로.
  const lo = first === undefined ? null : (first ?? today);
  const shown = date > today ? today : lo !== null && date < lo ? lo : date;
  const canPrev = lo !== null && shown > lo;
  const canNext = shown < today;

  useFocusEffect(
    useCallback(() => {
      setNow(new Date());
      const timer = setInterval(() => setNow(new Date()), MINUTE_MS);
      return () => clearInterval(timer);
    }, []),
  );

  // 첫 기록 날은 처음과 기록이 바뀔 때 다시 읽는다.
  useEffect(() => {
    if (sheetOpen) return;
    let alive = true;
    firstRecordDay(getRuntime().db, tz)
      .then((f) => alive && setFirst(f))
      .catch((e) => console.warn('day first failed', e));
    return () => {
      alive = false;
    };
  }, [tz, lastSaved, blockVersion, sheetOpen]);

  const load = useCallback(async (): Promise<Day> => {
    const db = getRuntime().db;
    const at = Date.now();
    const bounds = dayBounds(shown, tz);
    const entries = await loadTimelineEntries(db, bounds[0], bounds[1]);
    const plans =
      shown === localParts(new Date(at), tz).date
        ? (await planBlocksOn(db, shown, tz)).map((b) => ({ start: b.start_at, end: b.end_at, label: planLabel(b) }))
        : [];
    return { date: shown, column: buildColumn({ day: bounds, tz, now: at, entries, plans }) };
  }, [shown, tz]);

  // 기록이 바뀌면 다시 읽는다. 1분마다는 오늘을 볼 때만(진행 중 블록이 자람).
  const tick = shown === today ? now.getTime() : 0;
  // 늦게 끝난 옛 읽기가 새 날짜를 덮지 않게 alive로 버린다.
  useEffect(() => {
    if (sheetOpen || first === undefined) return;
    let alive = true;
    load()
      .then((d) => {
        if (!alive) return;
        setDay(d);
        setFailed(false);
      })
      .catch((e) => {
        console.warn('day load failed', e);
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [load, lastSaved, blockVersion, sheetOpen, tick, first, retry]);

  // 처음 한 번만: 오늘이면 지금(시간표와 같게), 지난 날이면 그날 첫 기록이 위쪽에, 기록이 없으면 9시. 날을 넘겨도 자리 유지.
  useEffect(() => {
    if (!day || scrolled.current) return;
    scrolled.current = true;
    const firstBlock = day.column.blocks[0];
    const minute = day.date === today ? localParts(now, tz).minuteOfDay : firstBlock ? firstBlock.from : 9 * 60;
    scrollRef.current?.scrollTo({ y: scrollYFor(minute), animated: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 처음 한 번만(now·today가 바뀌어도 다시 스크롤하지 않음)
  }, [day]);

  const go = (dir: -1 | 1) => {
    if ((dir < 0 && !canPrev) || (dir > 0 && !canNext)) return;
    setDate(shiftDate(shown, dir));
  };

  // 가로로 크게 밀 때만 날을 넘긴다(세로 스크롤과 겹치지 않게).
  const pan = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetX([-24, 24])
    .failOffsetY([-12, 12])
    .onEnd((e) => {
      if (e.translationX <= -SWIPE_DX) go(1);
      else if (e.translationX >= SWIPE_DX) go(-1);
    });

  return (
    <View style={styles.container}>
      <Pressable style={styles.back} onPress={() => router.back()} accessibilityRole='button' accessibilityLabel='뒤로, 지난 기록'>
        <Text style={styles.text} maxFontSizeMultiplier={MAX_SCALE}>
          ‹ 지난 기록
        </Text>
      </Pressable>
      <View style={styles.nav}>
        <Pressable style={styles.arrow} disabled={!canPrev} onPress={() => go(-1)} accessibilityRole='button' accessibilityLabel='앞 날' accessibilityState={{ disabled: !canPrev }}>
          <Text style={[styles.arrowText, !canPrev && styles.dim]} maxFontSizeMultiplier={MAX_SCALE}>
            ‹
          </Text>
        </Pressable>
        <Text style={styles.text} maxFontSizeMultiplier={MAX_SCALE} accessibilityRole='header'>
          {longDateLabel(shown, today)}
        </Text>
        <Pressable style={styles.arrow} disabled={!canNext} onPress={() => go(1)} accessibilityRole='button' accessibilityLabel='다음 날' accessibilityState={{ disabled: !canNext }}>
          <Text style={[styles.arrowText, !canNext && styles.dim]} maxFontSizeMultiplier={MAX_SCALE}>
            ›
          </Text>
        </Pressable>
      </View>
      {failed && !day ? (
        <View style={styles.failed}>
          <Text style={styles.text} maxFontSizeMultiplier={MAX_SCALE}>
            기록을 불러오지 못했어요
          </Text>
          <Pressable style={styles.retry} onPress={() => setRetry((n) => n + 1)} accessibilityRole='button'>
            <Text style={styles.text} maxFontSizeMultiplier={MAX_SCALE}>
              다시 시도
            </Text>
          </Pressable>
        </View>
      ) : day ? (
        <GestureDetector gesture={pan}>
          <View style={styles.flex}>
            <TimelineBody days={[day]} tz={tz} now={now} today={today} scrollRef={scrollRef} />
          </View>
        </GestureDetector>
      ) : (
        <View style={styles.flex} />
      )}
      <CatStrip from='left' />
    </View>
  );
}

const useStyles = makeStyles((t) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: t.wall },
    flex: { flex: 1 },
    back: { height: 36, justifyContent: 'center', paddingHorizontal: 16 },
    nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 48, paddingHorizontal: 8 },
    arrow: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
    arrowText: { color: t.text, fontSize: 20 },
    dim: { opacity: 0.3 },
    text: { color: t.text, fontSize: 17 },
    failed: { alignItems: 'center', paddingTop: 32, gap: 8 },
    retry: { minHeight: 48, paddingHorizontal: 24, borderRadius: 24, borderWidth: 1.5, borderColor: t.border, justifyContent: 'center' },
  }),
);
