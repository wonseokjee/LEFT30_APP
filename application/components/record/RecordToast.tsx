import React, { useEffect, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text, TextInput } from '@/components/ui/Text';

import { saveEntry, undoEntry } from '@/record/entries';
import { getRuntime, rescheduleNow, syncNow } from '@/runtime/appRuntime';
import { useAppStore } from '@/store/appStore';
import { SAVE_FAILED_TEXT } from './texts';
import { makeStyles, useTheme } from '@/theme/theme';

const MAX_SCALE = 1.3;
const VISIBLE_MS = 3000;
const MEMO_MAX = 500;

// 저장 후 3초 토스트: "공부 기록 · 메모 추가 · 되돌리기", 놓친 시간은 "8칸 식사 기록 · 되돌리기"(H6·H12).
// 메모는 여기서만 입력한다(한 칸 답만).
// 닫힐 때 동기화한다. 그래서 되돌리기 전에 서버로 먼저 나가지 않는다.
export default function RecordToast() {
  const styles = useStyles();
  const t = useTheme();
  const lastSaved = useAppStore((s) => s.lastSaved);
  const setLastSaved = useAppStore((s) => s.setLastSaved);
  const [editing, setEditing] = useState(false);
  const [memo, setMemo] = useState('');
  // 되돌리기·메모 저장이 실패하면 닫지 않고 한 줄로 알린다(eng review D12). 다시 누르면 재시도한다.
  const [failed, setFailed] = useState(false);

  const dismiss = () => {
    setEditing(false);
    setMemo('');
    setFailed(false);
    setLastSaved(null);
    void syncNow();
  };

  useEffect(() => {
    if (!lastSaved || editing || failed) return;
    const timer = setTimeout(dismiss, VISIBLE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastSaved, editing, failed]);

  if (!lastSaved) return null;
  const { saved, previous, label, memo: canMemo } = lastSaved;
  const first = saved[0];

  const undo = async () => {
    try {
      const db = getRuntime().db;
      for (let i = 0; i < saved.length; i++) await undoEntry(db, saved[i], previous[i] ?? null);
    } catch (e) {
      console.warn('undo failed', e);
      setFailed(true);
      return;
    }
    void rescheduleNow();
    dismiss();
  };

  const saveMemo = async () => {
    try {
      const note = memo.trim();
      await saveEntry(getRuntime().db, [{ ...first, note: note.length > 0 ? note : null, updated_at: Date.now() }]);
    } catch (e) {
      console.warn('memo save failed', e);
      setFailed(true);
      return;
    }
    dismiss();
  };

  if (editing) {
    return (
      <View style={[styles.toast, styles.wrap]}>
        {failed && (
          <Text style={styles.failedLine} maxFontSizeMultiplier={MAX_SCALE}>
            {SAVE_FAILED_TEXT}
          </Text>
        )}
        <TextInput
          style={styles.input}
          value={memo}
          onChangeText={setMemo}
          maxLength={MEMO_MAX}
          placeholder='메모'
          placeholderTextColor={t.sub}
          autoFocus
          multiline
          maxFontSizeMultiplier={MAX_SCALE}
        />
        <TouchableOpacity style={styles.action} onPress={saveMemo}>
          <Text style={styles.actionText} maxFontSizeMultiplier={MAX_SCALE}>
            저장
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.toast}>
      <Text style={[styles.text, failed && styles.failedText]} maxFontSizeMultiplier={MAX_SCALE}>
        {failed ? SAVE_FAILED_TEXT : (lastSaved.text ?? `${label} 기록`)}
      </Text>
      {canMemo && (
        <TouchableOpacity
          style={styles.action}
          onPress={() => {
            setMemo(first.note ?? '');
            setEditing(true);
          }}
        >
          <Text style={styles.actionText} maxFontSizeMultiplier={MAX_SCALE}>
            메모 추가
          </Text>
        </TouchableOpacity>
      )}
      <TouchableOpacity style={styles.action} onPress={undo}>
        <Text style={styles.actionText} maxFontSizeMultiplier={MAX_SCALE}>
          되돌리기
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const useStyles = makeStyles((t) => StyleSheet.create({
  toast: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 96,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: t.cell,
    borderRadius: 8,
    paddingHorizontal: 16,
  },
  text: {
    flex: 1,
    color: t.text,
    fontSize: 13,
  },
  failedText: {
    color: t.sub,
  },
  wrap: {
    flexWrap: 'wrap',
  },
  failedLine: {
    width: '100%',
    color: t.sub,
    fontSize: 13,
    paddingTop: 8,
  },
  action: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  actionText: {
    color: t.text,
    fontSize: 13,
    textDecorationLine: 'underline',
    textDecorationColor: t.line,
  },
  input: {
    flex: 1,
    color: t.text,
    fontSize: 16,
    paddingVertical: 12,
  },
}));
