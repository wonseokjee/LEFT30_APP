import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '@/components/ui/Text';
import { MAX_SCALE } from '@/components/timer/sheetStyle';
import { SYSTEM_ITEMS } from '@/db/types';
import { makeStyles } from '@/theme/theme';

/*
 * 알림 답 7칸(left30-visual.md 4.3e H1·H9·H10). 기록 시트·놓친 시간 시트가 같이 쓴다.
 *   [일][공부][운동][식사]    4열, 칸 높이 56, 간격 8, 글자 17. 순서는 늘 같다(쓰는 순서로 움직이지 않음).
 *   [이동][쉼][기타][    ]    네 번째 자리는 빈칸.
 * 안 고른 칸 = 칸 채움 + 1dp 테두리(H10). 지금 답(고치기) = 칸 채움 + 본문색 2dp 테두리(H9), 화면 읽기 "선택됨".
 * 색 점은 없다(P3).
 */
const ROWS = [SYSTEM_ITEMS.slice(0, 4), SYSTEM_ITEMS.slice(4)];

export default function AnswerGrid({
  selected,
  onPick,
  labelFor = (name) => `${name} 기록`,
}: {
  selected?: string | null;
  onPick: (itemId: string, name: string) => void;
  labelFor?: (name: string) => string;
}) {
  const styles = useStyles();
  return (
    <View style={styles.grid}>
      {ROWS.map((row, r) => (
        <View key={r} style={styles.row}>
          {row.map((it) => {
            const on = it.id === selected;
            return (
              <TouchableOpacity
                key={it.id}
                style={[styles.cell, on && styles.cellOn]}
                onPress={() => onPick(it.id, it.name)}
                accessibilityRole='button'
                accessibilityLabel={labelFor(it.name)}
                accessibilityState={{ selected: on }}
              >
                <Text style={styles.cellText} maxFontSizeMultiplier={MAX_SCALE} numberOfLines={1}>
                  {it.name}
                </Text>
              </TouchableOpacity>
            );
          })}
          {row.length < 4 && <View style={styles.blank} />}
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) =>
  StyleSheet.create({
    grid: { rowGap: 8 },
    row: { flexDirection: 'row', columnGap: 8 },
    cell: {
      flex: 1,
      minHeight: 56,
      borderRadius: 8,
      backgroundColor: t.cell,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 4,
    },
    cellOn: { borderWidth: 2, borderColor: t.text },
    blank: { flex: 1 },
    cellText: { color: t.text, fontSize: 17 },
  }),
);
