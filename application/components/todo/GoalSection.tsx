import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Modal, Pressable, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text, TextInput } from '@/components/ui/Text';
import { STUDY_ITEM } from '@/db/types';
import { deviceTz } from '@/lib/localTime';
import { copyGoals, goalsOn, loadGoalLines, putGoal, restoreGoal, type GoalLine } from '@/record/goals';
import { setItemHidden } from '@/record/items';
import { shiftDate } from '@/record/todoLogic';
import { getRuntime, syncSoon } from '@/runtime/appRuntime';
import { useAppStore } from '@/store/appStore';
import { makeStyles, useTheme } from '@/theme/theme';
import { SAVE_FAILED_TEXT } from '@/components/record/texts';
import GoalAddSheet, { RenameSheet } from './GoalAddSheet';

const MAX_SCALE = 1.3;
const FOLD_AT = 4;

export type GoalToast = { text: string; undo?: () => Promise<void> };

// "1h 10m", "40m", "2h", "0"(D6)
export function goalTime(min: number): string {
  if (min <= 0) return '0';
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h === 0 ? `${m}m` : m === 0 ? `${h}h` : `${h}h ${m}m`;
}

// 화면 읽기용 "1시간 15분"
export function goalSpeech(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (min <= 0) return '0분';
  return h === 0 ? `${m}분` : m === 0 ? `${h}시간` : `${h}시간 ${m}분`;
}

// 시·분 두 칸 → 분. 비면 0, 숫자가 아니면 null.
export function parseHM(h: string, m: string): number | null {
  const hh = h.trim() === '' ? 0 : Number(h);
  const mm = m.trim() === '' ? 0 : Number(m);
  if (!Number.isInteger(hh) || !Number.isInteger(mm) || hh < 0 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

export function overLimitText(remaining: number): string {
  return `하루 목표는 24시간까지, ${goalSpeech(remaining)} 남았어요`;
}

/*
 * 할 일 맨 위 목표 줄(visual 4.3d D2~D16, H3, T9).
 *   오늘 목표                       4h
 *   TOEIC                    40m / 1h      ← 목표(뒤)만 누르면 시·분 두 칸으로 고침(D7). 길게 누르면 [이름 바꾸기][숨기기](D12)
 *   공부                     15m / 1h      ← 공부 줄은 맨 아래(R8). 따로 줄이 없는 공부 아래 항목도 여기(R20)
 *   목표 n개 더 ⌄                           ← 4줄 넘으면 접음(D8)
 *   + 목표
 * 목표 0개: "오늘 집중할 것과 시간을 정해 보세요" + [+ 목표] [어제와 동일](어제 목표가 있을 때, D9·D11)
 * 실제는 타이머 공부만(2026-11-26 결정).
 */
export default function GoalSection({ date, onToast, version }: { date: string; onToast: (t: GoalToast) => void; version: number }) {
  const styles = useStyles();
  const goalAdd = useAppStore((s) => s.goalAdd);
  const closeGoalAdd = useAppStore((s) => s.closeGoalAdd);
  const [lines, setLines] = useState<GoalLine[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [yesterday, setYesterday] = useState(false);
  const [open, setOpen] = useState(false); // 접힌 줄 펼침(화면에 있는 동안 유지)
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [menu, setMenu] = useState<GoalLine | null>(null);
  const [renaming, setRenaming] = useState<GoalLine | null>(null);

  // 목표·항목을 고친 뒤마다 load()를 부르므로 여기서 동기화를 예약한다(W2). 고친 게 없으면 요청도 없다.
  const load = useCallback(() => {
    const db = getRuntime().db;
    syncSoon();
    (async () => {
      const ls = await loadGoalLines(db, date, deviceTz(), Date.now());
      setLines(ls);
      setYesterday(ls.length === 0 && (await goalsOn(db, shiftDate(date, -1))).length > 0);
      setFailed(false);
    })().catch((e) => {
      console.warn('goals load failed', e);
      setFailed(true);
    });
  }, [date]);

  useEffect(load, [load, version]);

  // 다른 화면(아침 제안 [새로 짜기], 홈 "오늘 계획 없음")에서 추가 시트를 열어 달라고 했을 때(D4)
  useEffect(() => {
    if (goalAdd) {
      setAdding(true);
      closeGoalAdd();
    }
  }, [goalAdd, closeGoalAdd]);

  const save = async (line: GoalLine, minutes: number) => {
    const db = getRuntime().db;
    try {
      const r = await putGoal(db, date, line.item_id, minutes, Date.now());
      if (!r.ok) {
        onToast({ text: overLimitText(r.remaining) });
        return false;
      }
      setEditing(null);
      if (r.removed) {
        const removed = r.removed;
        onToast({
          text: `${line.name} 목표를 뺐어요`,
          undo: async () => {
            const back = await restoreGoal(db, date, removed, Date.now());
            if (!back.ok) onToast({ text: overLimitText(back.remaining) });
            load();
          },
        });
      } else {
        AccessibilityInfo.announceForAccessibility(`${goalSpeech(minutes)}으로 저장`);
      }
      load();
      return true;
    } catch (e) {
      console.warn('goal save failed', e);
      setEditing(null);
      onToast({ text: SAVE_FAILED_TEXT });
      load();
      return false;
    }
  };

  const sameAsYesterday = async () => {
    try {
      await copyGoals(getRuntime().db, shiftDate(date, -1), date, Date.now());
      load();
    } catch (e) {
      console.warn('copy goals failed', e);
      onToast({ text: SAVE_FAILED_TEXT });
    }
  };

  const hide = async (line: GoalLine) => {
    setMenu(null);
    await setItemHidden(getRuntime().db, line.item_id, true, Date.now()).catch((e) => console.warn('hide failed', e));
    onToast({ text: `${line.name}을 최근 칩에서 숨겼어요` });
    load();
  };

  if (failed) {
    return (
      <TouchableOpacity style={styles.linkHit} onPress={load} accessibilityRole='button'>
        <Text style={styles.sub} maxFontSizeMultiplier={MAX_SCALE}>
          목표를 불러오지 못했어요 · 다시 시도
        </Text>
      </TouchableOpacity>
    );
  }
  if (!lines) return <View style={styles.placeholder} />;

  const total = lines.reduce((s, l) => s + l.target_minutes, 0);
  const editingIdx = editing ? lines.findIndex((l) => l.item_id === editing) : -1;
  const folded = lines.length > FOLD_AT && !open && editingIdx < FOLD_AT;
  const shown = folded ? lines.slice(0, FOLD_AT) : lines;
  const sheet = (
    <>
      <GoalAddSheet
        visible={adding}
        date={date}
        taken={lines.map((l) => l.item_id)}
        onClose={() => {
          setAdding(false);
          syncSoon(); // 시트 안에서 이름 바꾸기·숨기기만 하고 닫은 경우
        }}
        onAdded={load}
        onToast={onToast}
      />
      <Modal visible={menu !== null} transparent animationType='fade' onRequestClose={() => setMenu(null)}>
        <Pressable style={styles.menuOverlay} onPress={() => setMenu(null)}>
          {menu && (
            <View style={styles.menu}>
              <TouchableOpacity style={styles.menuItem} onPress={() => (setRenaming(menu), setMenu(null))}>
                <Text style={styles.text} maxFontSizeMultiplier={MAX_SCALE}>
                  이름 바꾸기
                </Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.menuItem} onPress={() => hide(menu)}>
                <Text style={styles.text} maxFontSizeMultiplier={MAX_SCALE}>
                  숨기기
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </Pressable>
      </Modal>
      <RenameSheet
        item={renaming ? { id: renaming.item_id, name: renaming.name } : null}
        onClose={() => setRenaming(null)}
        onDone={() => {
          setRenaming(null);
          load();
        }}
      />
    </>
  );

  if (lines.length === 0) {
    return (
      <View style={styles.wrap}>
        <Text style={styles.sub} maxFontSizeMultiplier={MAX_SCALE}>
          오늘 집중할 것과 시간을 정해 보세요
        </Text>
        <View style={styles.links}>
          <TouchableOpacity style={styles.linkHit} onPress={() => setAdding(true)} accessibilityRole='button'>
            <Text style={styles.link} maxFontSizeMultiplier={MAX_SCALE}>
              + 목표
            </Text>
          </TouchableOpacity>
          {yesterday && (
            <TouchableOpacity style={styles.linkHit} onPress={sameAsYesterday} accessibilityRole='button'>
              <Text style={styles.link} maxFontSizeMultiplier={MAX_SCALE}>
                어제와 동일
              </Text>
            </TouchableOpacity>
          )}
        </View>
        {sheet}
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text style={styles.text} maxFontSizeMultiplier={MAX_SCALE}>
          오늘 목표
        </Text>
        <Text style={styles.text} maxFontSizeMultiplier={MAX_SCALE} accessibilityLabel={`합계 ${goalSpeech(total)}`}>
          {goalTime(total)}
        </Text>
      </View>
      {shown.map((l) => (
        <GoalRow
          key={l.item_id}
          line={l}
          editing={editing === l.item_id}
          onEdit={() => setEditing(l.item_id)}
          onCancel={() => setEditing(null)}
          onSave={(m) => save(l, m)}
          onLongPress={l.item_id === STUDY_ITEM ? undefined : () => setMenu(l)}
        />
      ))}
      {folded && (
        <TouchableOpacity
          style={styles.linkHit}
          onPress={() => setOpen(true)}
          accessibilityRole='button'
          accessibilityLabel={`목표 ${lines.length - FOLD_AT}개 더 보기`}
        >
          <Text style={styles.sub} maxFontSizeMultiplier={MAX_SCALE}>
            목표 {lines.length - FOLD_AT}개 더 ⌄
          </Text>
        </TouchableOpacity>
      )}
      <TouchableOpacity style={styles.linkHit} onPress={() => setAdding(true)} accessibilityRole='button'>
        <Text style={styles.link} maxFontSizeMultiplier={MAX_SCALE}>
          + 목표
        </Text>
      </TouchableOpacity>
      {sheet}
    </View>
  );
}

function GoalRow(p: {
  line: GoalLine;
  editing: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSave: (minutes: number) => Promise<boolean>;
  onLongPress?: () => void;
}) {
  const styles = useStyles();
  const t = useTheme();
  const { line } = p;
  const [h, setH] = useState('');
  const [m, setM] = useState('');
  const minRef = useRef<React.ElementRef<typeof TextInput>>(null);
  const saved = useRef(false);

  useEffect(() => {
    if (!p.editing) return;
    saved.current = false;
    setH(String(Math.floor(line.target_minutes / 60)));
    setM(String(line.target_minutes % 60));
  }, [p.editing, line.target_minutes]);

  const commit = async () => {
    if (saved.current) return;
    const v = parseHM(h, m);
    if (v === null) return p.onCancel();
    saved.current = true;
    if (!(await p.onSave(v))) saved.current = false;
  };

  return (
    <View style={styles.row}>
      <Pressable style={styles.nameHit} onLongPress={p.onLongPress} delayLongPress={400} disabled={!p.onLongPress}>
        <Text style={styles.text} numberOfLines={1} maxFontSizeMultiplier={MAX_SCALE}>
          {line.name}
        </Text>
      </Pressable>
      {p.editing ? (
        <View style={styles.inputs}>
          <TextInput
            style={styles.input}
            value={h}
            onChangeText={(v) => setH(v.replace(/[^0-9]/g, '').slice(0, 2))}
            keyboardType='number-pad'
            returnKeyType='next'
            autoFocus
            selectTextOnFocus
            onSubmitEditing={() => minRef.current?.focus()}
            maxFontSizeMultiplier={MAX_SCALE}
            accessibilityLabel='목표 시간, 시간'
          />
          <Text style={styles.sub} maxFontSizeMultiplier={MAX_SCALE}>
            시간
          </Text>
          <TextInput
            ref={minRef}
            style={styles.input}
            value={m}
            onChangeText={(v) => setM(v.replace(/[^0-9]/g, '').slice(0, 2))}
            keyboardType='number-pad'
            returnKeyType='done'
            selectTextOnFocus
            onSubmitEditing={commit}
            onBlur={() => setTimeout(commit, 0)}
            maxFontSizeMultiplier={MAX_SCALE}
            accessibilityLabel='목표 시간, 분'
            placeholderTextColor={t.sub}
          />
          <Text style={styles.sub} maxFontSizeMultiplier={MAX_SCALE}>
            분
          </Text>
        </View>
      ) : (
        <TouchableOpacity
          style={styles.valueHit}
          onPress={p.onEdit}
          accessibilityRole='button'
          accessibilityLabel={`${line.name}, ${goalSpeech(line.actual_minutes)} 함, 목표 ${goalSpeech(line.target_minutes)}, 두 번 눌러 목표 수정`}
        >
          <Text style={styles.text} maxFontSizeMultiplier={MAX_SCALE} numberOfLines={1}>
            {goalTime(line.actual_minutes)} / <Text style={styles.target}>{goalTime(line.target_minutes)}</Text>
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const useStyles = makeStyles((t) =>
  StyleSheet.create({
    wrap: { marginBottom: 8 },
    placeholder: { minHeight: 44 },
    head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 36 },
    row: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
    nameHit: { flex: 1, minHeight: 48, justifyContent: 'center' },
    valueHit: { flex: 1, minHeight: 48, alignItems: 'flex-end', justifyContent: 'center' },
    text: { color: t.text, fontSize: 17 },
    sub: { color: t.sub, fontSize: 14 },
    target: { textDecorationLine: 'underline', textDecorationStyle: 'dotted' },
    inputs: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    input: {
      minWidth: 48,
      minHeight: 44,
      paddingHorizontal: 8,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: t.text,
      backgroundColor: t.cell,
      color: t.text,
      fontSize: 17,
      textAlign: 'center',
    },
    links: { flexDirection: 'row', gap: 20 },
    linkHit: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
    link: { color: t.text, fontSize: 15, textDecorationLine: 'underline' },
    menuOverlay: { flex: 1, backgroundColor: t.overlay, justifyContent: 'center', alignItems: 'center' },
    menu: { backgroundColor: t.sheet, borderRadius: 12, paddingVertical: 4, minWidth: 200 },
    menuItem: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 16 },
  }),
);
