import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Text } from '@/components/ui/Text';
import Calendar from '@/components/history/Calendar';
import CatStrip, { STRIP_H } from '@/components/home/CatStrip';
import { deviceTz, localParts, MINUTE_MS } from '@/lib/localTime';
import { durationText } from '@/record/timerHome';
import {
  dayRows,
  emptyRunLabel,
  firstRecordDay,
  hmText,
  loadPage,
  monthRange,
  periodStats,
  shortDateLabel,
  spokenDate,
  weekStart,
  type DayRow,
  type ListItem,
  type PeriodStats,
} from '@/record/history';
import { dayBounds } from '@/record/timeline';
import { shiftDate } from '@/record/timetable';
import { getRuntime } from '@/runtime/appRuntime';
import { useAppStore } from '@/store/appStore';
import { makeStyles } from '@/theme/theme';

/*
 * 지난 기록(timer-modes CEO 5, visual 4.3g K1~K12). 시간표 오른쪽 위 [지난 기록]으로 들어온다.
 *
 *   ‹ 지난 기록
 *   [날짜별 | 주간 | 월간]                 ← 늘 날짜별로 열림(K4)
 *   날짜별: 11/27 (오늘) [▓▓ ▒▒▒  ] 공부 0:40   ← 줄 누르면 그날 자세히
 *           11/1~11/20 기록 없음               ← 아래로 내리면 앞 기록 날로 건너뛰며 더 읽음(R41)
 *   주간·월간: ‹ 기간 › / 타이머 공부 합계 / 평균·공부한 날 / 달력 / 공부 아래 항목별(K3)
 *
 * 다시 읽기: 1분마다는 오늘 줄·오늘이 든 기간만, 기록이 바뀌면(lastSaved·blockVersion) 전체.
 */

const MAX_SCALE = 1.3;
type Tab = 'day' | 'week' | 'month';
const TABS: [Tab, string][] = [
  ['day', '날짜별'],
  ['week', '주간'],
  ['month', '월간'],
];

export default function HistoryScreen() {
  const styles = useStyles();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('day');
  const [now, setNow] = useState(() => Date.now());
  const tz = deviceTz();
  const today = localParts(new Date(now), tz).date;

  useFocusEffect(
    useCallback(() => {
      setNow(Date.now());
      const timer = setInterval(() => setNow(Date.now()), MINUTE_MS);
      return () => clearInterval(timer);
    }, []),
  );

  const openDay = (date: string) => router.push({ pathname: '/day', params: { date } });

  return (
    <View style={styles.container}>
      <Pressable style={styles.back} onPress={() => router.back()} accessibilityRole='button' accessibilityLabel='뒤로, 시간표'>
        <Text style={styles.backText} maxFontSizeMultiplier={MAX_SCALE}>
          ‹ 지난 기록
        </Text>
      </Pressable>
      <View style={styles.tabs} accessibilityRole='tablist'>
        {TABS.map(([key, label]) => (
          <Pressable
            key={key}
            style={[styles.tab, tab === key && styles.tabOn]}
            onPress={() => setTab(key)}
            accessibilityRole='tab'
            accessibilityState={{ selected: tab === key }}
          >
            <Text style={styles.tabText} maxFontSizeMultiplier={MAX_SCALE}>
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
      {tab === 'day' ? (
        <DayList tz={tz} now={now} today={today} onOpen={openDay} />
      ) : (
        <Period key={tab} unit={tab} tz={tz} now={now} today={today} onOpen={openDay} />
      )}
      <CatStrip from='left' />
    </View>
  );
}

// 기록이 바뀐 신호(저장·되돌리기·블록·기록 시트 닫힘).
function useDataSignals() {
  const lastSaved = useAppStore((s) => s.lastSaved);
  const blockVersion = useAppStore((s) => s.blockVersion);
  const sheetOpen = useAppStore((s) => s.sheetSlot !== null);
  return { lastSaved, blockVersion, sheetOpen };
}

function Failed({ onRetry }: { onRetry: () => void }) {
  const styles = useStyles();
  return (
    <View style={styles.failed}>
      <Text style={styles.rowText} maxFontSizeMultiplier={MAX_SCALE}>
        기록을 불러오지 못했어요
      </Text>
      <Pressable style={styles.retry} onPress={onRetry} accessibilityRole='button'>
        <Text style={styles.rowText} maxFontSizeMultiplier={MAX_SCALE}>
          다시 시도
        </Text>
      </Pressable>
    </View>
  );
}

// 1초가 넘게 걸릴 때만 보이는 옅은 뼈대(D32).
function useSlow(loading: boolean): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!loading) {
      setSlow(false);
      return;
    }
    const t = setTimeout(() => setSlow(true), 1000);
    return () => clearTimeout(t);
  }, [loading]);
  return slow;
}

function DayList(p: { tz: string; now: number; today: string; onOpen: (date: string) => void }) {
  const styles = useStyles();
  const sig = useDataSignals();
  const [items, setItems] = useState<ListItem[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [pages, setPages] = useState(1);
  const [failed, setFailed] = useState(false);
  const [moreFailed, setMoreFailed] = useState(false);
  const busy = useRef(false); // 더 읽기 하나씩
  const seq = useRef(0); // 다시 읽기: 마지막 것만 반영
  const slow = useSlow(items === null && !failed);
  const { tz, today } = p;

  // 처음·기록이 바뀌면: 불러 둔 쪽 수만큼 오늘부터 다시 읽는다.
  const reload = useCallback(async () => {
    const mine = ++seq.current;
    try {
      const db = getRuntime().db;
      const now = Date.now();
      const first = await firstRecordDay(db, tz);
      let all: ListItem[] = [];
      let start: string | null = localParts(new Date(now), tz).date;
      for (let i = 0; i < pages && start; i++) {
        const page = await loadPage(db, start, tz, now, first);
        all = all.concat(page.items);
        start = page.next;
      }
      if (mine !== seq.current) return;
      setItems(all);
      setNext(start);
      setFailed(false);
    } catch (e) {
      console.warn('history load failed', e);
      if (mine === seq.current) setFailed(true);
    }
  }, [tz, pages]);

  useEffect(() => {
    if (sig.sheetOpen) return;
    void reload();
    // pages는 더 읽기에서 따로 늘린다(여기서 다시 읽지 않음).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig.lastSaved, sig.blockVersion, sig.sheetOpen, tz, today]);

  // 1분마다: 오늘 줄만 다시 계산(진행 중 타이머).
  useEffect(() => {
    if (!items || items.length === 0) return;
    const head = items[0];
    if (head.kind !== 'day' || head.row.date !== today) return;
    let alive = true;
    dayRows(getRuntime().db, today, today, tz, p.now)
      .then(([row]) => alive && setItems((cur) => (cur && cur[0]?.kind === 'day' ? [{ kind: 'day', row }, ...cur.slice(1)] : cur)))
      .catch((e) => console.warn('history today failed', e));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.now]);

  const more = async () => {
    if (!next || busy.current) return;
    busy.current = true;
    const mine = seq.current;
    try {
      const db = getRuntime().db;
      const now = Date.now();
      const page = await loadPage(db, next, tz, now, await firstRecordDay(db, tz));
      if (mine !== seq.current) return; // 그 사이 전체 다시 읽기가 있었음
      setItems((cur) => [...(cur ?? []), ...page.items]);
      setNext(page.next);
      setPages((n) => n + 1);
      setMoreFailed(false);
    } catch (e) {
      console.warn('history more failed', e);
      setMoreFailed(true);
    } finally {
      busy.current = false;
    }
  };

  if (failed && !items) return <Failed onRetry={() => void reload()} />;
  if (!items) return slow ? <Skeleton /> : <View style={styles.flex} />;

  return (
    <FlatList
      style={styles.flex}
      contentContainerStyle={styles.list}
      data={items}
      keyExtractor={(it) => (it.kind === 'day' ? it.row.date : `e${it.from}`)}
      onEndReached={() => void more()}
      onEndReachedThreshold={0.5}
      renderItem={({ item }) =>
        item.kind === 'day' ? (
          <DayLine row={item.row} tz={tz} today={today} onPress={() => p.onOpen(item.row.date)} />
        ) : (
          <View style={styles.row}>
            <Text style={styles.subText} maxFontSizeMultiplier={MAX_SCALE}>
              {emptyRunLabel(item.from, item.to)}
            </Text>
          </View>
        )
      }
      ListFooterComponent={
        moreFailed ? (
          <Pressable style={styles.row} onPress={() => void more()} accessibilityRole='button'>
            <Text style={styles.subText} maxFontSizeMultiplier={MAX_SCALE}>
              더 불러오지 못했어요 · 다시 시도
            </Text>
          </Pressable>
        ) : null
      }
    />
  );
}

function Skeleton() {
  const styles = useStyles();
  return (
    <View style={styles.list}>
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={styles.row}>
          <View style={styles.skel} />
        </View>
      ))}
    </View>
  );
}

// 날짜 줄(K8·K9·K12): 날짜 17 + 세 단계 막대 + '공부 h:mm' 14.
function DayLine({ row, tz, today, onPress }: { row: DayRow; tz: string; today: string; onPress: () => void }) {
  const styles = useStyles();
  const start = dayBounds(row.date, tz)[0];
  const speech = row.recorded
    ? `${spokenDate(row.date)}, 타이머 공부 ${durationText(row.studyMs)}, 다른 기록 ${durationText(row.otherMs)}`
    : `${spokenDate(row.date)}, 기록 없음`;
  return (
    <Pressable style={styles.row} onPress={onPress} accessibilityRole='button' accessibilityLabel={speech}>
      <Text style={styles.date} maxFontSizeMultiplier={MAX_SCALE} numberOfLines={1}>
        {shortDateLabel(row.date, today)}
      </Text>
      <View style={styles.bar}>
        {row.bar.map((b, i) => (
          <View
            key={i}
            style={[
              styles.part,
              b.kind === 'study' ? styles.study : styles.other,
              { left: `${((b.from - start) / row.dayMs) * 100}%`, width: `${((b.to - b.from) / row.dayMs) * 100}%` },
            ]}
          />
        ))}
      </View>
      <Text style={styles.num} maxFontSizeMultiplier={MAX_SCALE} numberOfLines={1}>
        {row.recorded ? `공부 ${hmText(row.studyMs)}` : '기록 없음'}
      </Text>
    </Pressable>
  );
}

function Period(p: { unit: 'week' | 'month'; tz: string; now: number; today: string; onOpen: (date: string) => void }) {
  const styles = useStyles();
  const sig = useDataSignals();
  const { unit, tz, today } = p;
  const [anchor, setAnchor] = useState(() => (unit === 'week' ? weekStart(today) : monthRange(today).from));
  const [first, setFirst] = useState<string | null | undefined>(undefined);
  const [stats, setStats] = useState<PeriodStats | null>(null);
  const [failed, setFailed] = useState(false);
  const seq = useRef(0);
  const slow = useSlow(stats === null && !failed);

  const range = unit === 'week' ? { from: anchor, to: shiftDate(anchor, 6) } : monthRange(anchor);
  const step = (dir: -1 | 1) =>
    unit === 'week'
      ? shiftDate(anchor, 7 * dir)
      : (() => {
          const [y, m] = anchor.split('-').map(Number);
          const d = new Date(Date.UTC(y, m - 1 + dir, 1));
          return d.toISOString().slice(0, 10);
        })();
  const firstAnchor = first ? (unit === 'week' ? weekStart(first) : monthRange(first).from) : null;
  const lastAnchor = unit === 'week' ? weekStart(today) : monthRange(today).from;
  const canPrev = firstAnchor !== null && anchor > firstAnchor;
  const canNext = anchor < lastAnchor;

  const load = useCallback(async () => {
    const mine = ++seq.current;
    try {
      const db = getRuntime().db;
      const f = await firstRecordDay(db, tz);
      const s = await periodStats(db, range.from, range.to, tz, Date.now(), f);
      if (mine !== seq.current) return; // 그 사이 기간을 넘김
      setFirst(f);
      setStats(s);
      setFailed(false);
    } catch (e) {
      console.warn('history period failed', e);
      if (mine === seq.current) setFailed(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anchor, unit, tz]);

  useEffect(() => {
    if (sig.sheetOpen) return;
    void load();
  }, [load, sig.lastSaved, sig.blockVersion, sig.sheetOpen]);

  // 1분마다: 오늘이 든 기간만 다시 계산.
  useEffect(() => {
    if (today >= range.from && today <= range.to) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.now]);

  const title = unit === 'week' ? `${md(range.from)} – ${md(range.to)}` : `${anchor.slice(0, 4)}년 ${Number(anchor.slice(5, 7))}월`;

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.list}>
      <View style={styles.nav}>
        <Pressable style={styles.arrow} disabled={!canPrev} onPress={() => setAnchor(step(-1))} accessibilityRole='button' accessibilityLabel={unit === 'week' ? '앞 주' : '앞 달'} accessibilityState={{ disabled: !canPrev }}>
          <Text style={[styles.arrowText, !canPrev && styles.dim]} maxFontSizeMultiplier={MAX_SCALE}>
            ‹
          </Text>
        </Pressable>
        <Text style={styles.rowText} maxFontSizeMultiplier={MAX_SCALE}>
          {title}
        </Text>
        <Pressable style={styles.arrow} disabled={!canNext} onPress={() => setAnchor(step(1))} accessibilityRole='button' accessibilityLabel={unit === 'week' ? '다음 주' : '다음 달'} accessibilityState={{ disabled: !canNext }}>
          <Text style={[styles.arrowText, !canNext && styles.dim]} maxFontSizeMultiplier={MAX_SCALE}>
            ›
          </Text>
        </Pressable>
      </View>
      {failed && !stats ? (
        <Failed onRetry={() => void load()} />
      ) : !stats ? (
        slow ? <Skeleton /> : null
      ) : (
        <>
          <Text style={styles.total} maxFontSizeMultiplier={MAX_SCALE} accessibilityLabel={`타이머 공부 ${durationText(stats.totalMs)}`}>
            타이머 공부 {hmText(stats.totalMs)}
          </Text>
          <Text style={styles.subLine} maxFontSizeMultiplier={MAX_SCALE}>
            하루 평균 {hmText(stats.avgMs)} · 공부한 날 {stats.studiedDays}/{stats.countedDays}
          </Text>
          <Calendar cells={stats.cells} onPress={p.onOpen} />
          {stats.byItem.length > 0 && (
            <Text style={[styles.subLine, styles.items]} maxFontSizeMultiplier={MAX_SCALE}>
              {stats.byItem.map((x) => `${x.name} ${hmText(x.ms)}`).join(' · ')}
            </Text>
          )}
        </>
      )}
    </ScrollView>
  );
}

const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;

const useStyles = makeStyles((t) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: t.wall },
    flex: { flex: 1 },
    back: { height: 48, justifyContent: 'center', paddingHorizontal: 16 },
    backText: { color: t.text, fontSize: 17 },
    tabs: { flexDirection: 'row', gap: 6, paddingHorizontal: 16, marginBottom: 8 },
    tab: { flex: 1, height: 48, borderRadius: 8, borderWidth: 1, borderColor: t.border, backgroundColor: t.cell, alignItems: 'center', justifyContent: 'center' },
    tabOn: { borderWidth: 2, borderColor: t.text },
    tabText: { color: t.text, fontSize: 17 },
    list: { paddingHorizontal: 16, paddingBottom: 24 + STRIP_H },
    row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.line },
    date: { width: 104, color: t.text, fontSize: 17 },
    bar: { flex: 1, height: 10, borderRadius: 5, backgroundColor: t.cell, overflow: 'hidden' },
    // 조각 사이 2dp 틈(K8): 양쪽 1dp씩 안으로.
    part: { position: 'absolute', top: 0, bottom: 0, borderLeftWidth: 1, borderRightWidth: 1, borderColor: t.cell },
    study: { backgroundColor: t.acc },
    other: { backgroundColor: t.border },
    // 막대 끝이 줄마다 같게: 숫자 칸 폭을 고정하고 오른쪽 맞춤('공부 12:34'·'기록 없음'이 1.3배에서도 들어감).
    num: { minWidth: 92, textAlign: 'right', color: t.sub, fontSize: 14 },
    rowText: { color: t.text, fontSize: 17 },
    subText: { color: t.sub, fontSize: 14 },
    skel: { flex: 1, height: 14, borderRadius: 7, backgroundColor: t.cell },
    failed: { alignItems: 'center', paddingTop: 32, gap: 8 },
    retry: { minHeight: 48, paddingHorizontal: 24, borderRadius: 24, borderWidth: 1.5, borderColor: t.border, justifyContent: 'center' },
    nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 48 },
    arrow: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
    arrowText: { color: t.text, fontSize: 20 },
    dim: { opacity: 0.3 },
    total: { color: t.text, fontSize: 22, lineHeight: 31, marginTop: 4 },
    subLine: { color: t.sub, fontSize: 14, lineHeight: 20, marginBottom: 10 },
    items: { marginTop: 10 },
  }),
);
