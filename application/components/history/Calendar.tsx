import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui/Text';
import { hmText, spokenDate, type CalendarCell } from '@/record/history';
import { shiftDate } from '@/record/timetable';
import { makeStyles } from '@/theme/theme';

/*
 * 지난 기록 달력(디자인 6 K1·K10·K11). 주간 = 그 주 한 줄, 월간 = 한 달(앞뒤 달 날짜는 흐리게 날짜만).
 * 칸 = 날짜 + 그날 타이머 공부 h:mm, 누르면 언제나 그날 자세히. 첫 기록 전·미래 칸은 흐리고 누를 수 없다.
 * 칸 = (화면 폭 − 24) ÷ 7 × 52dp(달력만 좌우 12dp, 360dp 폰에서 48dp). 칸 글자는 1.15배까지(K11).
 */

const CELL_H = 52;
const CELL_SCALE = 1.15;
const HEAD = ['월', '화', '수', '목', '금', '토', '일'];

export default function Calendar({ cells, onPress }: { cells: CalendarCell[]; onPress: (date: string) => void }) {
  const styles = useStyles();
  if (cells.length === 0) return null;
  // 월요일부터 일요일까지로 채운다(월간의 앞뒤 달 날짜).
  const first = cells[0].date;
  const last = cells[cells.length - 1].date;
  const wd = (d: string) => (new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7;
  const grid: (CalendarCell | { date: string; outside: true })[] = [];
  for (let i = wd(first); i > 0; i--) grid.push({ date: shiftDate(first, -i), outside: true });
  grid.push(...cells);
  for (let i = 1; i <= 6 - wd(last); i++) grid.push({ date: shiftDate(last, i), outside: true });

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        {HEAD.map((h) => (
          <Text key={h} style={styles.head} maxFontSizeMultiplier={CELL_SCALE}>
            {h}
          </Text>
        ))}
      </View>
      <View style={styles.grid}>
        {grid.map((c) => {
          const day = Number(c.date.slice(8, 10));
          if ('outside' in c) {
            return (
              <View key={c.date} style={styles.cell} importantForAccessibility='no-hide-descendants'>
                <View style={[styles.inner, styles.outside]}>
                  <Text style={styles.date} maxFontSizeMultiplier={CELL_SCALE}>
                    {day}
                  </Text>
                </View>
              </View>
            );
          }
          const label = c.studyMs === null ? spokenDate(c.date) : `${spokenDate(c.date)}, 타이머 공부 ${hmText(c.studyMs)}`;
          return (
            <Pressable
              key={c.date}
              style={styles.cell}
              disabled={!c.enabled}
              onPress={() => onPress(c.date)}
              accessibilityRole='button'
              accessibilityLabel={label}
              accessibilityState={{ disabled: !c.enabled }}
            >
              <View style={[styles.inner, !c.enabled && styles.off]}>
                <Text style={styles.date} maxFontSizeMultiplier={CELL_SCALE}>
                  {day}
                </Text>
                {c.studyMs !== null && (
                  <Text style={styles.num} maxFontSizeMultiplier={CELL_SCALE} numberOfLines={1}>
                    {hmText(c.studyMs)}
                  </Text>
                )}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) =>
  StyleSheet.create({
    // 바깥 여백 16에서 4를 되돌려 달력만 좌우 12dp(K10)
    wrap: { marginHorizontal: -4 },
    row: { flexDirection: 'row', height: 22 },
    head: { flex: 1, textAlign: 'center', color: t.sub, fontSize: 13 },
    grid: { flexDirection: 'row', flexWrap: 'wrap' },
    cell: { width: `${100 / 7}%`, height: CELL_H, padding: 2 },
    inner: { flex: 1, borderRadius: 6, backgroundColor: t.cell, alignItems: 'center', justifyContent: 'center' },
    outside: { opacity: 0.35, backgroundColor: 'transparent' },
    // 첫 기록 전·미래 칸: 앞뒤 달 날짜처럼 흐리게(누를 수 없음이 보이게).
    off: { opacity: 0.35, backgroundColor: 'transparent' },
    date: { color: t.text, fontSize: 13, lineHeight: 17 },
    num: { color: t.text, fontSize: 13, lineHeight: 17 },
  }),
);
