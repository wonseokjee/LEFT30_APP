import React, { useState, type RefObject } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import { Text } from '@/components/ui/Text';
import { localParts } from '@/lib/localTime';
import { hhmm } from '@/record/recordLogic';
import { isPastSlot, slotAtMinute } from '@/record/timetable';
import { blockAt, DAY_MIN, type TimelineBlock, type TimelineColumn } from '@/record/timeline';
import { useAppStore } from '@/store/appStore';
import { makeStyles, type Theme } from '@/theme/theme';
import { STRIP_H } from '@/components/home/CatStrip';

/*
 * 시간표 본문(4.3a): 시각 눈금 + 날짜 열 1~2개 + 지금 선 + 타이머 블록 정보 시트.
 * 시간표 탭(어제·오늘 두 열)과 그날 자세히(한 열, 4.3g K5)가 같이 쓴다(eng 7 R43, D1 Smaller).
 *
 *   ScrollView ┬ 00:00 … 23:00 눈금
 *              ├ [열][열]      블록·멈춤 점선·계획 상자, 누르면 기록 시트(지난 칸만) / 정보 시트(타이머)
 *              └ 지금 선       오늘 열이 있을 때만
 */

export const MAX_SCALE = 1.3;
// 1분 = 1.1dp(30분 = 33dp, 4.3a)
export const MIN_DP = 1.1;
const HEIGHT = DAY_MIN * MIN_DP;
const LABEL_WIDTH = 44;
const PAD = 16;
const PAD_TOP = 8;
const GAP = 8;
const NOW_BOX = 20;
const BLOCK_GAP = 2;

// 4.3a 시간표 색. 블록 채움(낮 #E0CCB7·밤 #57504A)과 옅은 구간(#E9D9C7·#48423E)은 4.3a 값, 눈금은 폰에서 다시 본다.
function palette(t: Theme) {
  return {
    bg: t.wall,
    text: t.text,
    sub: t.sub,
    acc: t.acc,
    line: t.border,
    fill: t.dark ? '#57504A' : '#E0CCB7',
    soft: t.dark ? '#48423E' : '#E9D9C7',
    grid: t.dark ? 'rgba(255,255,255,0.08)' : 'rgba(90,64,48,0.10)',
  };
}

const HOW_LABEL: Record<string, string> = { stopwatch: '스톱워치', pomodoro: '뽀모도로', timer: '타이머' };

export type Day = { date: string; column: TimelineColumn };

// '지금' 선이 화면 위쪽 1/3쯤 오게 할 스크롤 위치.
export function scrollYFor(minuteOfDay: number): number {
  return Math.max(0, minuteOfDay * MIN_DP - 200);
}

export function TimelineBody(p: {
  days: Day[];
  tz: string;
  now: Date;
  today: string;
  scrollRef?: RefObject<ScrollView | null>;
}) {
  const styles = useStyles();
  const openSheet = useAppStore((s) => s.openSheet);
  const [info, setInfo] = useState<TimelineBlock | null>(null);
  const { tz, now } = p;
  const showNow = p.days.some((d) => d.date === p.today);
  const nowTop = localParts(now, tz).minuteOfDay * MIN_DP;

  // 누른 자리의 30분 칸 기록 시트. 지금 칸과 미래는 반응하지 않는다.
  const openAt = (date: string, minute: number) => {
    const slot = slotAtMinute(date, tz, minute);
    if (slot && isPastSlot(slot, new Date())) openSheet(slot);
  };

  const onEmpty = (day: Day) => (e: GestureResponderEvent) => {
    const minute = e.nativeEvent.locationY / MIN_DP;
    if (!blockAt(day.column, minute)) openAt(day.date, minute);
  };

  const onBlock = (day: Day, b: TimelineBlock) => (e: GestureResponderEvent) => {
    if (b.timer) setInfo(b);
    else openAt(day.date, b.from + e.nativeEvent.locationY / MIN_DP);
  };

  const column = (day: Day) => {
    const byKey = new Map(day.column.blocks.map((b) => [b.key, b]));
    return (
      <Pressable key={day.date} style={styles.column} onPress={onEmpty(day)} accessible={false}>
        {day.column.plans.map((pl, i) => (
          <View
            key={`plan${i}`}
            pointerEvents='none'
            style={[styles.plan, { top: pl.from * MIN_DP, height: (pl.to - pl.from) * MIN_DP - BLOCK_GAP }]}
          >
            <Text style={styles.planText} maxFontSizeMultiplier={MAX_SCALE} numberOfLines={1}>
              {pl.label}
            </Text>
          </View>
        ))}
        {day.column.blocks.map((b) => {
          const [id, idx] = b.key.split(':');
          const prev = b.linked ? byKey.get(`${id}:${Number(idx) - 1}`) : undefined;
          return (
            <React.Fragment key={b.key}>
              {prev && <Dots from={prev.to} to={b.from} />}
              <Pressable
                onPress={onBlock(day, b)}
                style={[
                  styles.block,
                  { top: b.from * MIN_DP, height: Math.max(2, (b.to - b.from) * MIN_DP - (b.running ? 0 : BLOCK_GAP)) },
                  b.running && styles.blockLive,
                ]}
                accessibilityRole='button'
                accessibilityLabel={`${b.name}${b.running ? ' 진행 중' : ''}, ${hhmm(new Date(b.startAt), tz)}부터 ${hhmm(new Date(b.endAt), tz)}까지`}
              >
                {b.soft.map(([s, t], i) => (
                  <View
                    key={i}
                    pointerEvents='none'
                    style={[styles.soft, { top: (s - b.from) * MIN_DP, height: (t - s) * MIN_DP }]}
                  />
                ))}
                {b.showName && (
                  <Text style={styles.blockText} maxFontSizeMultiplier={MAX_SCALE} numberOfLines={1}>
                    {b.name}
                    {b.running ? ' 진행 중' : ''}
                  </Text>
                )}
              </Pressable>
            </React.Fragment>
          );
        })}
      </Pressable>
    );
  };

  return (
    <>
      <ScrollView ref={p.scrollRef} contentContainerStyle={styles.body}>
        <View style={styles.hours}>
          {Array.from({ length: 24 }, (_, h) => (
            <Text key={h} style={styles.hour} maxFontSizeMultiplier={MAX_SCALE}>
              {`${String(h).padStart(2, '0')}:00`}
            </Text>
          ))}
        </View>
        {Array.from({ length: 24 }, (_, h) => (
          <View key={h} pointerEvents='none' style={[styles.hourLine, { top: PAD_TOP + h * 60 * MIN_DP }]} />
        ))}
        <View style={styles.columns}>
          {p.days.map((d, i) => (
            <React.Fragment key={d.date}>
              {i > 0 && <View pointerEvents='none' style={styles.divider} />}
              {column(d)}
            </React.Fragment>
          ))}
        </View>
        {showNow && (
          <View pointerEvents='none' style={[styles.now, { top: PAD_TOP + nowTop - NOW_BOX / 2 }]}>
            <Text style={styles.nowText} maxFontSizeMultiplier={1} numberOfLines={1}>
              {hhmm(now, tz)}
            </Text>
            {/* 열 배치를 그대로 따라 그려 선은 오늘 열에만(어제 열은 지금이 아니다) */}
            {p.days.map((d, i) => (
              <React.Fragment key={d.date}>
                {i > 0 && <View style={styles.nowGap} />}
                <View style={d.date === p.today ? styles.nowLine : styles.nowSkip} />
              </React.Fragment>
            ))}
          </View>
        )}
      </ScrollView>
      <BlockSheet block={info} tz={tz} onClose={() => setInfo(null)} />
    </>
  );
}

// 5분 이상 멈춘 틈: 앞뒤 조각을 잇는 점선(PAUSE).
function Dots({ from, to }: { from: number; to: number }) {
  const styles = useStyles();
  const top = from * MIN_DP;
  const height = (to - from) * MIN_DP;
  const count = Math.max(1, Math.floor(height / 5));
  return (
    <View pointerEvents='none' style={[styles.dots, { top, height }]}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={styles.dot} />
      ))}
    </View>
  );
}

// 타이머 블록 시트: 이름·방식·시각(4.3a 블록 누름). 고치기는 끝 시각 고치기와 함께 나중에.
function BlockSheet({ block, tz, onClose }: { block: TimelineBlock | null; tz: string; onClose: () => void }) {
  const styles = useStyles();
  if (!block) return null;
  const range = `${hhmm(new Date(block.startAt), tz)}–${block.running ? '지금' : hhmm(new Date(block.endAt), tz)}`;
  return (
    <Modal visible transparent animationType='slide' onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <View style={styles.handle} />
          <Text style={styles.sheetTitle} maxFontSizeMultiplier={MAX_SCALE}>
            {block.name}
          </Text>
          <Text style={styles.sheetLine} maxFontSizeMultiplier={MAX_SCALE}>
            {HOW_LABEL[block.how] ?? block.how} · {range}
            {block.running ? ' · 진행 중' : ''}
          </Text>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const useStyles = makeStyles((t) => {
  const C = palette(t);
  return StyleSheet.create({
    body: { flexDirection: 'row', paddingHorizontal: PAD, paddingTop: PAD_TOP, paddingBottom: 24 + STRIP_H, gap: GAP },
    hourLine: {
      position: 'absolute',
      left: PAD + LABEL_WIDTH + GAP,
      right: PAD,
      height: StyleSheet.hairlineWidth,
      backgroundColor: C.grid,
    },
    hours: { width: LABEL_WIDTH, marginTop: -8 },
    hour: { height: 60 * MIN_DP, color: C.sub, fontSize: 13 },
    columns: { flex: 1, flexDirection: 'row', height: HEIGHT },
    divider: { width: StyleSheet.hairlineWidth, marginHorizontal: GAP / 2, backgroundColor: C.grid },
    column: { flex: 1, height: HEIGHT },
    block: {
      position: 'absolute',
      left: 0,
      right: 0,
      backgroundColor: C.fill,
      borderLeftWidth: 3,
      borderLeftColor: C.acc,
      borderRadius: 3,
      paddingHorizontal: 6,
      overflow: 'hidden',
    },
    blockLive: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0, opacity: 0.85 },
    soft: { position: 'absolute', left: 0, right: 0, backgroundColor: C.soft },
    blockText: { color: C.text, fontSize: 12, marginTop: 2 },
    plan: {
      position: 'absolute',
      left: 0,
      right: 0,
      borderWidth: 1.4,
      borderStyle: 'dashed',
      borderColor: C.line,
      borderRadius: 4,
      paddingHorizontal: 6,
    },
    planText: { color: C.sub, fontSize: 12, marginTop: 2 },
    dots: { position: 'absolute', left: 1, width: 2, justifyContent: 'space-between', overflow: 'hidden' },
    dot: { width: 2, height: 2, borderRadius: 1, backgroundColor: C.acc },
    now: { position: 'absolute', left: PAD, right: PAD, height: NOW_BOX, flexDirection: 'row', alignItems: 'center' },
    // 바탕색으로 그 자리의 시각 숫자를 가린다.
    nowText: {
      width: LABEL_WIDTH + GAP,
      height: NOW_BOX,
      lineHeight: NOW_BOX,
      backgroundColor: C.bg,
      color: C.text,
      fontSize: 13,
    },
    nowLine: { flex: 1, height: 2, backgroundColor: C.acc },
    nowSkip: { flex: 1 },
    nowGap: { width: StyleSheet.hairlineWidth + GAP },
    overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
    sheet: { backgroundColor: '#1c1a18', paddingHorizontal: 24, paddingTop: 8, paddingBottom: 32, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
    handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: C.line, marginBottom: 16 },
    sheetTitle: { color: C.text, fontSize: 18, marginBottom: 8 },
    sheetLine: { color: C.sub, fontSize: 14 },
  });
});
