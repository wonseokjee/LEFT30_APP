import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui/Text';
import { useAppStore } from '@/store/appStore';
import { makeStyles } from '@/theme/theme';

// 서버 기록을 내려받는 동안 한 줄(W2 복원). 버튼 없이 글만, 저장 토스트와 같은 자리·모양.
export default function RestoreLine() {
  const styles = useStyles();
  const restoring = useAppStore((s) => s.restoring);
  const toast = useAppStore((s) => s.lastSaved);
  if (!restoring || toast) return null;
  return (
    <View style={styles.line} pointerEvents='none' accessibilityLiveRegion='polite'>
      <Text style={styles.text} maxFontSizeMultiplier={1.3}>
        기록을 불러오는 중
      </Text>
    </View>
  );
}

const useStyles = makeStyles((t) => StyleSheet.create({
  line: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 96,
    backgroundColor: t.cell,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  text: {
    color: t.sub,
    fontSize: 13,
  },
}));
