import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui/Text';
import { useFocusEffect, useRouter } from 'expo-router';
import { deviceTz, localParts, MINUTE_MS } from '@/lib/localTime';
import { shiftDate } from '@/record/timetable';
import { buildColumn, dayBounds, loadTimelineEntries, planLabel } from '@/record/timeline';
import { planBlocksOn } from '@/record/todoLogic';
import { getRuntime } from '@/runtime/appRuntime';
import { useAppStore } from '@/store/appStore';
import { makeStyles } from '@/theme/theme';
import { MAX_SCALE, scrollYFor, TimelineBody, type Day } from './DayColumn';

const LABEL_WIDTH = 44;

type Loaded = { yesterday: Day; today: Day };

/*
 * 시간표 = 구간 타임라인(left30-visual.md 4.3a, 타이머 개편 T4). 어제·오늘 두 열.
 *   블록: 같은 채움 + 왼쪽 강조선, 이름은 위쪽(15분 미만은 이름 없음), 사이 2dp 틈.
 *   멈춤 1~5분·뽀모도로 휴식은 옅게, 5분 이상 멈춤은 빈 틈 + 점선. 진행 중은 지금까지 자란다.
 *   계획: 기록이 없는 곳에만 점선 상자 "계획 업무".
 * 누르기: 알림 답 블록·지난 빈 곳 → 그 30분 칸의 기록 시트(빈 부분만 채움). 타이머 블록 → 그 기록 시트(이름·방식·시각).
 * 빈 곳 시작·끝 고르기(D29)와 짧은 블록 고르는 시트(G12)는 아직 없다.
 */
export default function Timetable() {
  const styles = useStyles();
  const router = useRouter();
  const sheetSlot = useAppStore((s) => s.sheetSlot);
  const lastSaved = useAppStore((s) => s.lastSaved);
  const blockVersion = useAppStore((s) => s.blockVersion);
  const [now, setNow] = useState(() => new Date());
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const scrolled = useRef(false);
  const scrollRef = useRef<ScrollView>(null);

  const tz = deviceTz();
  const today = localParts(now, tz).date;
  const yesterday = shiftDate(today, -1);

  const load = useCallback(async () => {
    const db = getRuntime().db;
    const at = Date.now();
    const yDay = dayBounds(yesterday, tz);
    const tDay = dayBounds(today, tz);
    const entries = await loadTimelineEntries(db, yDay[0], tDay[1]);
    const plans = (await planBlocksOn(db, today, tz)).map((b) => ({
      start: b.start_at,
      end: b.end_at,
      label: planLabel(b),
    }));
    setLoaded({
      yesterday: { date: yesterday, column: buildColumn({ day: yDay, tz, now: at, entries }) },
      // 계획 상자는 오늘 열에만(D27)
      today: { date: today, column: buildColumn({ day: tDay, tz, now: at, entries, plans }) },
    });
  }, [today, yesterday, tz]);

  // 탭에 들어올 때마다, 1분마다(진행 중 블록이 자란다), 기록 시트가 닫히거나 저장·되돌리기가 있을 때 다시 읽는다.
  useFocusEffect(
    useCallback(() => {
      setNow(new Date());
      const timer = setInterval(() => setNow(new Date()), MINUTE_MS);
      return () => clearInterval(timer);
    }, []),
  );
  useEffect(() => {
    if (sheetSlot) return;
    load()
      .then(() => setFailed(false))
      .catch((e) => {
        console.warn('timetable load failed', e);
        setFailed(true);
      });
  }, [load, sheetSlot, lastSaved, blockVersion, now]);

  // 처음 그릴 때 '지금' 선이 화면 위쪽 1/3쯤 오도록 내린다.
  useEffect(() => {
    if (!loaded || scrolled.current) return;
    scrolled.current = true;
    scrollRef.current?.scrollTo({ y: scrollYFor(localParts(now, tz).minuteOfDay), animated: false });
  }, [loaded, now, tz]);

  // 읽기 실패(D30): 그 자리에 한 줄 + [다시 시도]. 불러오는 중에는 아무것도 그리지 않는다(D32).
  if (failed && !loaded) {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.failTitle} maxFontSizeMultiplier={MAX_SCALE}>
          시간표를 불러오지 못했어요
        </Text>
        <Text style={styles.failLine} maxFontSizeMultiplier={MAX_SCALE}>
          기록은 지워지지 않았어요
        </Text>
        <Pressable style={styles.retry} onPress={() => setNow(new Date())} accessibilityRole='button'>
          <Text style={styles.retryText} maxFontSizeMultiplier={MAX_SCALE}>
            다시 시도
          </Text>
        </Pressable>
      </View>
    );
  }
  if (!loaded) return <View style={styles.container} />;

  return (
    <View style={styles.container}>
      {/* 오른쪽 위 버튼 하나(CEO 5 D6·D9, visual 4.3g) */}
      <View style={styles.top}>
        <Pressable style={styles.historyButton} onPress={() => router.push('/history')} accessibilityRole='button'>
          <Text style={styles.historyText} maxFontSizeMultiplier={MAX_SCALE}>
            지난 기록
          </Text>
        </Pressable>
      </View>
      <View style={styles.header}>
        <View style={{ width: LABEL_WIDTH }} />
        <Text style={styles.headerText} maxFontSizeMultiplier={MAX_SCALE}>
          어제
        </Text>
        <Text style={[styles.headerText, styles.headerOn]} maxFontSizeMultiplier={MAX_SCALE}>
          오늘
        </Text>
      </View>
      <TimelineBody days={[loaded.yesterday, loaded.today]} tz={tz} now={now} today={today} scrollRef={scrollRef} />
    </View>
  );
}

const useStyles = makeStyles((t) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: t.wall },
    center: { alignItems: 'center', justifyContent: 'center', gap: 4 },
    retry: { marginTop: 12, minHeight: 48, paddingHorizontal: 24, borderRadius: 24, borderWidth: 1.5, borderColor: t.border, justifyContent: 'center' },
    retryText: { color: t.text, fontSize: 17 },
    top: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 8 },
    historyButton: { minHeight: 48, paddingHorizontal: 12, justifyContent: 'center' },
    historyText: { color: t.text, fontSize: 17 },
    header: { flexDirection: 'row', paddingHorizontal: 16, paddingBottom: 12, gap: 8 },
    headerText: { flex: 1, color: t.sub, fontSize: 13, textAlign: 'center' },
    headerOn: { color: t.text },
    failTitle: { color: t.text, fontSize: 18, marginBottom: 8 },
    failLine: { color: t.sub, fontSize: 14 },
  }),
);
