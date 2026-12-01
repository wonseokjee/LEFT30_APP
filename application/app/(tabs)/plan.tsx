import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useNavigation } from 'expo-router';
import { Text } from '@/components/ui/Text';
import CatStrip from '@/components/home/CatStrip';
import HistoryView from '@/components/history/HistoryView';
import Timetable from '@/components/timetable/Timetable';
import { makeStyles } from '@/theme/theme';

/*
 * 시간표 탭(visual 4.3g K13, 2026-11-30). 로컬 SQLite만 읽는다.
 *
 *   [  오늘  |  지난 기록  ]     ← 옛 오른쪽 위 버튼 줄(48dp) 자리. 위쪽 탭 전환은 뒤로 기록에 쌓지 않는다(상태)
 *    오늘      = 어제·오늘 두 열 시간표
 *    지난 기록 = [날짜별 | 주간 | 월간] 본문. 그날 자세히(/day)에서 뒤로 오면 보던 곳 그대로(이 화면이 남아 있음)
 *   하단 [시간표] 탭을 다시 누르면 늘 [오늘].
 * 고양이 띠는 두 탭 모두 같다(K7). 홈의 오른쪽 탭이라 고양이는 왼쪽 끝에서 들어온다(visual 4.3).
 */
const MAX_SCALE = 1.3;
type Top = 'today' | 'history';
const TOPS: [Top, string][] = [
  ['today', '오늘'],
  ['history', '지난 기록'],
];

export default function Plan() {
  const styles = useStyles();
  const navigation = useNavigation();
  const [top, setTop] = useState<Top>('today');

  // 하단 탭을 누를 때(다른 탭에서 오거나 이 탭을 다시 누름)는 늘 [오늘]. 그날 자세히에서 뒤로 올 때는 그대로.
  useEffect(() => navigation.addListener('tabPress' as never, () => setTop('today')), [navigation]);

  return (
    <View style={styles.container}>
      <View style={styles.tabs} accessibilityRole='tablist'>
        {TOPS.map(([key, label]) => (
          <Pressable
            key={key}
            style={[styles.tab, top === key && styles.tabOn]}
            onPress={() => setTop(key)}
            accessibilityRole='tab'
            accessibilityState={{ selected: top === key }}
          >
            <Text style={styles.tabText} maxFontSizeMultiplier={MAX_SCALE}>
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
      {top === 'today' ? <Timetable /> : <HistoryView />}
      <CatStrip from='left' />
    </View>
  );
}

// H9 모양(고른 칸 = 칸 채움 + 본문색 2dp 테두리), 좌우 여백 12, 두 칸 같은 폭, 48dp, 본문 17(K13).
const useStyles = makeStyles((t) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: t.wall },
    tabs: { flexDirection: 'row', gap: 6, paddingHorizontal: 12, paddingTop: 4, paddingBottom: 8 },
    tab: { flex: 1, height: 48, borderRadius: 8, borderWidth: 1, borderColor: t.border, backgroundColor: t.cell, alignItems: 'center', justifyContent: 'center' },
    tabOn: { borderWidth: 2, borderColor: t.text },
    tabText: { color: t.text, fontSize: 17 },
  }),
);
