import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '@/components/ui/Text';

import { SAVE_FAILED_TEXT } from '@/components/record/texts';
import { localParts, MINUTE_MS } from '@/lib/localTime';
import { textOn } from '@/record/categoryStyle';
import { hhmm } from '@/record/recordLogic';
import { clamp } from '@/record/timerHome';
import { MAX_SCALE, useSheet } from './sheetStyle';
import { makeStyles } from '@/theme/theme';

/*
 * FORGOT B(디자인 리뷰 D11): 스톱워치가 3시간 넘게 돌면 앱을 열 때 한 번 묻는다.
 *   6시간째 진행 중, 끝난 시각을 고칠까요?
 *   [계속]                     ← 이 세션에서는 다시 묻지 않음
 *   [끝 시각 고치기] → − 13:45 + → [이 시각에 정지]
 * 24시간 자동 정지(2026-11-30) 뒤에도 같은 시트로 알린다. 끝은 자동 끝(maxAt)보다 늦출 수 없다.
 *   일시정지가 길어 멈춘 경우는 고칠 것이 없어 [확인]만(editable false).
 */
export default function ForgotSheet(p: {
  title: string;
  start: number;
  tz: string;
  maxAt?: number; // 없으면 지금
  keepLabel: string;
  saveLabel: string;
  editable?: boolean;
  onKeep: () => void;
  onStopAt: (at: number) => Promise<void>;
}) {
  const styles = useStyles();
  const sheet = useSheet();
  const { start, tz } = p;
  const top = () => p.maxAt ?? Date.now();
  const [editing, setEditing] = useState(false);
  const [at, setAt] = useState(top);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  // 고치기를 열 때 맨 끝(지금 또는 자동 끝)에서 시작한다.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setAt(top()), [editing]);

  const move = (min: number) => setAt((t) => clamp(t + min * MINUTE_MS, start + MINUTE_MS, top()));
  const stop = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await p.onStopAt(at);
    } catch (e) {
      console.warn('forgot stop failed', e);
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible transparent animationType='slide' onRequestClose={p.onKeep}>
      <Pressable style={sheet.overlay} onPress={p.onKeep}>
        <Pressable style={sheet.body} onPress={() => undefined}>
          <View style={sheet.handle} />
          <Text style={sheet.header} maxFontSizeMultiplier={MAX_SCALE}>
            {p.title}
          </Text>
          {failed && (
            <Text style={sheet.error} maxFontSizeMultiplier={MAX_SCALE}>
              {SAVE_FAILED_TEXT}
            </Text>
          )}
          {!editing ? (
            <>
              <TouchableOpacity style={sheet.secondary} onPress={p.onKeep}>
                <Text style={sheet.text} maxFontSizeMultiplier={MAX_SCALE}>
                  {p.keepLabel}
                </Text>
              </TouchableOpacity>
              {p.editable !== false && (
                <TouchableOpacity style={sheet.secondary} onPress={() => setEditing(true)}>
                  <Text style={sheet.text} maxFontSizeMultiplier={MAX_SCALE}>
                    끝 시각 고치기
                  </Text>
                </TouchableOpacity>
              )}
            </>
          ) : (
            <>
              <Text style={sheet.sub} maxFontSizeMultiplier={MAX_SCALE}>
                {when(start, tz)}에 시작
              </Text>
              <View style={styles.row}>
                {[-60, -15].map((m) => (
                  <Step key={m} min={m} onPress={() => move(m)} />
                ))}
                <Text style={styles.time} maxFontSizeMultiplier={MAX_SCALE} accessibilityLiveRegion='polite'>
                  {when(at, tz)}
                </Text>
                {[15, 60].map((m) => (
                  <Step key={m} min={m} onPress={() => move(m)} />
                ))}
              </View>
              <TouchableOpacity style={sheet.primary} onPress={stop} accessibilityLabel={`${when(at, tz)}, ${p.saveLabel}`}>
                <Text style={sheet.primaryText} maxFontSizeMultiplier={MAX_SCALE}>
                  {p.saveLabel}
                </Text>
              </TouchableOpacity>
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function Step({ min, onPress }: { min: number; onPress: () => void }) {
  const sheet = useSheet();
  const styles = useStyles();
  const text = Math.abs(min) === 60 ? '1시간' : `${Math.abs(min)}분`;
  return (
    <TouchableOpacity style={styles.step} onPress={onPress} accessibilityLabel={`${text} ${min < 0 ? '앞으로' : '뒤로'}`}>
      <Text style={sheet.sub} maxFontSizeMultiplier={MAX_SCALE}>
        {min < 0 ? '−' : '+'}
        {text}
      </Text>
    </TouchableOpacity>
  );
}

const useStyles = makeStyles((t) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  time: { color: t.text, fontSize: 24 },
  step: { minWidth: 56, minHeight: 48, borderRadius: 8, backgroundColor: t.cell, alignItems: 'center', justifyContent: 'center' },
}));

// 오늘이면 '13:45', 다른 날이면 '11/22 13:45'(24시간 넘은 세션은 시작과 끝 시각이 같을 수 있다).
export function when(ms: number, tz: string): string {
  const d = localParts(new Date(ms), tz).date;
  const today = localParts(new Date(), tz).date;
  const t = hhmm(new Date(ms), tz);
  return d === today ? t : `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))} ${t}`;
}
