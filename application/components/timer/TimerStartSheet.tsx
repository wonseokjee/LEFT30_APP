import React, { useCallback, useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Text, TextInput } from '@/components/ui/Text';

import { SAVE_FAILED_TEXT } from '@/components/record/texts';
import { STUDY_ITEM, STUDY_NAME, TIMER_HOWS, type TimerKind } from '@/db/types';
import { deviceTz, MINUTE_MS } from '@/lib/localTime';
import { findOrCreateItem, getItem, ITEM_NAME_MAX, recentItems, type ItemChip } from '@/record/items';
import { hhmm } from '@/record/recordLogic';
import {
  clamp,
  DEFAULT_PREFS,
  durationText,
  KIND_HINT,
  KIND_LABEL,
  POMODORO_PRESETS,
  pomodoroHint,
  readTimerPrefs,
  ROUNDS_MAX,
  ROUNDS_MIN,
  saveTimerPrefs,
  TIMER_MAX_MIN,
  TIMER_MIN_MIN,
  TIMER_STEP_MIN,
  type TimerPrefs,
} from '@/record/timerHome';
import { startTimer } from '@/record/timerLogic';
import { afterTimerChange, getRuntime } from '@/runtime/appRuntime';
import { MAX_SCALE, useSheet } from './sheetStyle';
import { makeStyles, useTheme } from '@/theme/theme';

/*
 * 타이머 시작 시트(visual 4.3e H2·H7·H8·H9·H10·H11, T21). 타이머는 늘 공부(H2).
 *   [스톱워치 | 뽀모도로 | 타이머]          ← 지난번 방식(맨 위)
 *   25분 집중 + 5분 휴식                     ← 방식 설명
 *   (25/5)(40/10)(50/10)  − 4바퀴 +          ← 뽀모도로 구간 / 타이머는 − 1시간 · 16:30까지 +
 *   공부
 *   (TOEIC)(수학)(+ 새 항목)  → 가로 한 줄   ← 공부 아래 내 항목, 지난번 칩이 골라짐(맨 앞), 다시 누르면 풀림
 *   [ 시작 ]                                 ← 강조 채움은 이것 하나(H9), 늘 보임(H11)
 * 고른 칸·칩·프리셋 = 칸 채움 + 본문색 2dp 테두리(H9). 안 고른 것 = 칸 채움 + 1dp 테두리(H10).
 * 새 항목을 치는 중에 [시작]을 누르면 그 이름을 먼저 항목으로 만들고(같은 이름이면 그 항목) 그것으로 시작(H8).
 * 못 불러오면 기본값(스톱워치·공부)으로 열고 칩 자리에 "불러오지 못했어요 · 다시 시도"(H7).
 */
export default function TimerStartSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const sheet = useSheet();
  const styles = useStyles();
  const t = useTheme();
  const { height } = useWindowDimensions();
  const [prefs, setPrefs] = useState<TimerPrefs>(DEFAULT_PREFS);
  const [chips, setChips] = useState<ItemChip[]>([]);
  const [loadFailed, setLoadFailed] = useState(false);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setLoadFailed(false);
    const db = getRuntime().db;
    (async () => {
      const p = await readTimerPrefs(db);
      const recent = await recentItems(db, STUDY_ITEM, Date.now());
      // 지난번 항목이 최근 칩에 없으면(30일 지남) 앞에 붙이고, 지워졌으면 비운다.
      if (p.itemId && !recent.some((c) => c.id === p.itemId)) {
        const it = await getItem(db, p.itemId);
        if (it) recent.unshift(it);
        else p.itemId = null;
      }
      setChips(recent);
      setPrefs(p);
    })().catch((e) => {
      console.warn('start sheet load failed', e);
      setPrefs(DEFAULT_PREFS);
      setChips([]);
      setLoadFailed(true);
    });
  }, []);

  useEffect(() => {
    if (!visible) return;
    setFailed(false);
    setAdding(false);
    setDraft('');
    load();
  }, [visible, load]);

  if (!visible) return null;
  const set = (patch: Partial<TimerPrefs>) => setPrefs((p) => ({ ...p, ...patch }));

  const addItem = async () => {
    if (!draft.trim()) return setAdding(false);
    try {
      const it = await findOrCreateItem(getRuntime().db, STUDY_ITEM, draft, Date.now());
      setChips((cs) => [it, ...cs.filter((c) => c.id !== it.id)]);
      set({ itemId: it.id });
      setAdding(false);
      setDraft('');
    } catch (e) {
      console.warn('add item failed', e);
      setFailed(true);
    }
  };

  const start = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const db = getRuntime().db;
      let itemId = prefs.itemId;
      // H8: 치는 중인 이름이 있으면 그 항목을 먼저 만들고 그것으로 시작한다.
      if (adding && draft.trim()) itemId = (await findOrCreateItem(db, STUDY_ITEM, draft, Date.now())).id;
      const next = { ...prefs, itemId };
      await startTimer(db, {
        kind: next.kind,
        itemId: itemId ?? STUDY_ITEM,
        now: Date.now(),
        tz: deviceTz(),
        minutes: next.kind === 'timer' ? next.minutes : undefined,
        pomodoro: next.kind === 'pomodoro' ? next.pomodoro : undefined,
      });
      await saveTimerPrefs(db, next);
      setFailed(false);
      onClose();
      await afterTimerChange();
    } catch (e) {
      console.warn('start timer failed', e);
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  const hint = prefs.kind === 'pomodoro' ? pomodoroHint(prefs.pomodoro) : KIND_HINT[prefs.kind];
  const tz = deviceTz();
  // 고른 칩이 맨 앞(H11)
  const ordered = [...chips].sort((a, b) => Number(b.id === prefs.itemId) - Number(a.id === prefs.itemId));

  return (
    <Modal visible transparent animationType='slide' onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Pressable style={sheet.overlay} onPress={onClose}>
          <Pressable style={[sheet.body, { maxHeight: height * 0.9 }]} onPress={() => undefined}>
            <View style={sheet.handle} />
            {failed && (
              <Text style={sheet.error} maxFontSizeMultiplier={MAX_SCALE}>
                {SAVE_FAILED_TEXT}
              </Text>
            )}
            <ScrollView style={styles.middle} contentContainerStyle={styles.middleInner} keyboardShouldPersistTaps='handled'>
              <View style={styles.segment} accessibilityRole='tablist'>
                {TIMER_HOWS.map((k: TimerKind) => {
                  const on = prefs.kind === k;
                  return (
                    <TouchableOpacity
                      key={k}
                      style={[styles.segCell, on ? styles.picked : styles.unpicked]}
                      onPress={() => set({ kind: k })}
                      accessibilityRole='tab'
                      accessibilityState={{ selected: on }}
                    >
                      <Text style={sheet.text} maxFontSizeMultiplier={MAX_SCALE}>
                        {KIND_LABEL[k]}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <Text style={sheet.sub} maxFontSizeMultiplier={MAX_SCALE}>
                {hint}
              </Text>

              {prefs.kind === 'pomodoro' && (
                <>
                  <View style={styles.row}>
                    {POMODORO_PRESETS.map((p) => {
                      const on = p.focus_min === prefs.pomodoro.focus_min && p.break_min === prefs.pomodoro.break_min;
                      return (
                        <Chip
                          key={p.focus_min}
                          on={on}
                          onPress={() => set({ pomodoro: { ...prefs.pomodoro, ...p } })}
                          label={`${p.focus_min}/${p.break_min}`}
                          a11y={pomodoroHint(p)}
                        />
                      );
                    })}
                  </View>
                  <Stepper
                    label={`${prefs.pomodoro.rounds}바퀴`}
                    onMinus={() =>
                      set({ pomodoro: { ...prefs.pomodoro, rounds: clamp(prefs.pomodoro.rounds - 1, ROUNDS_MIN, ROUNDS_MAX) } })
                    }
                    onPlus={() =>
                      set({ pomodoro: { ...prefs.pomodoro, rounds: clamp(prefs.pomodoro.rounds + 1, ROUNDS_MIN, ROUNDS_MAX) } })
                    }
                    unit='바퀴'
                  />
                </>
              )}
              {prefs.kind === 'timer' && (
                <Stepper
                  label={`${durationText(prefs.minutes * MINUTE_MS)} · ${hhmm(new Date(Date.now() + prefs.minutes * MINUTE_MS), tz)}까지`}
                  onMinus={() => set({ minutes: clamp(prefs.minutes - TIMER_STEP_MIN, TIMER_MIN_MIN, TIMER_MAX_MIN) })}
                  onPlus={() => set({ minutes: clamp(prefs.minutes + TIMER_STEP_MIN, TIMER_MIN_MIN, TIMER_MAX_MIN) })}
                  unit={`${TIMER_STEP_MIN}분`}
                />
              )}

              <Text style={sheet.header} maxFontSizeMultiplier={MAX_SCALE}>
                {STUDY_NAME}
              </Text>
              {loadFailed ? (
                <TouchableOpacity onPress={load} accessibilityRole='button' accessibilityLabel='불러오지 못했어요, 다시 시도'>
                  <Text style={sheet.sub} maxFontSizeMultiplier={MAX_SCALE}>
                    불러오지 못했어요 · 다시 시도
                  </Text>
                </TouchableOpacity>
              ) : (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps='handled' contentContainerStyle={styles.row}>
                  {ordered.map((c) => {
                    const on = prefs.itemId === c.id;
                    return <Chip key={c.id} on={on} onPress={() => set({ itemId: on ? null : c.id })} label={c.name} />;
                  })}
                  {adding ? (
                    <TextInput
                      style={styles.input}
                      value={draft}
                      onChangeText={setDraft}
                      maxLength={ITEM_NAME_MAX}
                      autoFocus
                      placeholder='새 항목'
                      placeholderTextColor={t.sub}
                      returnKeyType='done'
                      onSubmitEditing={addItem}
                      onBlur={addItem}
                      maxFontSizeMultiplier={MAX_SCALE}
                      accessibilityLabel='새 항목 이름'
                    />
                  ) : (
                    <Chip on={false} onPress={() => setAdding(true)} label='+ 새 항목' />
                  )}
                </ScrollView>
              )}
            </ScrollView>

            <TouchableOpacity
              style={[sheet.primary, saving && styles.busy]}
              onPress={start}
              disabled={saving}
              accessibilityLabel={`${KIND_LABEL[prefs.kind]} 시작`}
            >
              <Text style={sheet.primaryText} maxFontSizeMultiplier={MAX_SCALE}>
                시작
              </Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Chip({ on, onPress, label, a11y }: { on: boolean; onPress: () => void; label: string; a11y?: string }) {
  const sheet = useSheet();
  const styles = useStyles();
  return (
    <TouchableOpacity
      style={[styles.chip, on ? styles.picked : styles.unpicked]}
      onPress={onPress}
      accessibilityRole='button'
      accessibilityState={{ selected: on }}
      accessibilityLabel={a11y ?? label}
    >
      <Text style={sheet.text} maxFontSizeMultiplier={MAX_SCALE} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

function Stepper(p: { label: string; onMinus: () => void; onPlus: () => void; unit: string }) {
  const sheet = useSheet();
  const styles = useStyles();
  return (
    <View style={styles.stepper}>
      <TouchableOpacity style={[styles.stepBtn, styles.unpicked]} onPress={p.onMinus} accessibilityLabel={`${p.unit} 줄이기`}>
        <Text style={sheet.text}>−</Text>
      </TouchableOpacity>
      <Text style={sheet.text} maxFontSizeMultiplier={MAX_SCALE} accessibilityLiveRegion='polite'>
        {p.label}
      </Text>
      <TouchableOpacity style={[styles.stepBtn, styles.unpicked]} onPress={p.onPlus} accessibilityLabel={`${p.unit} 늘리기`}>
        <Text style={sheet.text}>+</Text>
      </TouchableOpacity>
    </View>
  );
}

const useStyles = makeStyles((t) =>
  StyleSheet.create({
    fill: { flex: 1 },
    middle: { flexGrow: 0 },
    middleInner: { gap: 12 },
    segment: { flexDirection: 'row', gap: 8 },
    segCell: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
    // H9: 고른 것 = 칸 채움 + 본문색 2dp 테두리. H10: 안 고른 것 = 칸 채움 + 1dp 테두리
    picked: { backgroundColor: t.cell, borderWidth: 2, borderColor: t.text },
    unpicked: { backgroundColor: t.cell, borderWidth: 1, borderColor: t.border },
    row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
    chip: { minHeight: 48, paddingHorizontal: 14, borderRadius: 24, justifyContent: 'center', maxWidth: 220 },
    input: {
      minHeight: 48,
      minWidth: 120,
      paddingHorizontal: 14,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: t.text,
      backgroundColor: t.cell,
      color: t.text,
      fontSize: 17,
    },
    stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    stepBtn: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
    busy: { opacity: 0.6 },
  }),
);
