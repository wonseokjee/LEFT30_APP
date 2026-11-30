import React, { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text, TextInput } from '@/components/ui/Text';
import { MAX_SCALE, useSheet } from '@/components/timer/sheetStyle';
import { SAVE_FAILED_TEXT } from '@/components/record/texts';
import { STUDY_ITEM, STUDY_NAME } from '@/db/types';
import { putGoal } from '@/record/goals';
import {
  findOrCreateItem,
  ITEM_NAME_MAX,
  itemsUnder,
  recentItems,
  renameItem,
  setItemHidden,
  type ItemChip,
} from '@/record/items';
import { getRuntime } from '@/runtime/appRuntime';
import { makeStyles, useTheme } from '@/theme/theme';
import { overLimitText, parseHM, type GoalToast } from './GoalSection';

/*
 * 목표 추가 시트(visual 4.3d D10·D12·D13, H3, T9).
 *   목표 추가
 *   [공부] [TOEIC] [수학] [+ 새 항목]        ← 오늘 목표가 없는 것만. 공부 아래 내 항목 최근 6(R15)
 *   TOEIC   [ 1 ] 시간 [ 30 ] 분             ← 칩을 고르면 시간 칸에 키보드
 *   [추가]                                    ← 누르면 줄이 생기고 시트는 열린 채, 그 칩만 빠짐
 *                                 [항목 관리] ← 이름 바꾸기·숨기기·숨긴 것 꺼내기
 * 새 이름이 이미 있으면(숨긴 것 포함) 그 항목을 고르고 숨김도 푼다(D13).
 */
export default function GoalAddSheet(p: {
  visible: boolean;
  date: string;
  taken: string[];
  onClose: () => void;
  onAdded: () => void;
  onToast: (t: GoalToast) => void;
}) {
  const sheet = useSheet();
  const styles = useStyles();
  const t = useTheme();
  const [chips, setChips] = useState<ItemChip[]>([]);
  const [picked, setPicked] = useState<ItemChip | null>(null);
  const [newName, setNewName] = useState<string | null>(null); // null = 새 항목 칸 닫힘
  const [h, setH] = useState('');
  const [m, setM] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const [managing, setManaging] = useState(false);
  const [saving, setSaving] = useState(false);
  const hourRef = useRef<React.ElementRef<typeof TextInput>>(null);
  const minRef = useRef<React.ElementRef<typeof TextInput>>(null);

  const load = useCallback(() => {
    recentItems(getRuntime().db, STUDY_ITEM, Date.now())
      .then(setChips)
      .catch((e) => console.warn('goal chips failed', e));
  }, []);

  useEffect(() => {
    if (!p.visible) return;
    setPicked(null);
    setNewName(null);
    setNote(null);
    load();
  }, [p.visible, load]);

  if (!p.visible) return null;
  const choices: ItemChip[] = [{ id: STUDY_ITEM, name: STUDY_NAME }, ...chips].filter((c) => !p.taken.includes(c.id));

  const pick = (c: ItemChip) => {
    setPicked(c);
    setH('');
    setM('');
    setTimeout(() => hourRef.current?.focus(), 50);
  };

  const confirmNew = async () => {
    if (!newName?.trim()) return setNewName(null);
    try {
      const before = await itemsUnder(getRuntime().db, STUDY_ITEM);
      const it = await findOrCreateItem(getRuntime().db, STUDY_ITEM, newName, Date.now());
      const existed = before.find((b) => b.id === it.id);
      setNote(existed ? `이미 있는 항목이에요. ${it.name}을 골랐어요` : null);
      setNewName(null);
      if (!chips.some((c) => c.id === it.id)) setChips((cs) => [it, ...cs]);
      pick(it);
    } catch (e) {
      console.warn('new item failed', e);
      p.onToast({ text: SAVE_FAILED_TEXT });
    }
  };

  const add = async () => {
    if (!picked || saving) return;
    const v = parseHM(h, m);
    if (v === null || v <= 0) return;
    setSaving(true);
    try {
      const r = await putGoal(getRuntime().db, p.date, picked.id, v, Date.now());
      if (!r.ok) {
        p.onToast({ text: overLimitText(r.remaining) });
        return;
      }
      setPicked(null);
      setNote(null);
      p.onAdded(); // 시트는 열린 채, 그 칩만 빠진다
    } catch (e) {
      console.warn('add goal failed', e);
      p.onToast({ text: SAVE_FAILED_TEXT });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible transparent animationType='slide' onRequestClose={p.onClose}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Pressable style={sheet.overlay} onPress={p.onClose}>
          <Pressable style={sheet.body} onPress={() => undefined}>
            <View style={sheet.handle} />
            <Text style={sheet.header} maxFontSizeMultiplier={MAX_SCALE}>
              목표 추가
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps='handled' contentContainerStyle={styles.row}>
              {choices.map((c) => (
                <Chip key={c.id} label={c.name} on={picked?.id === c.id} onPress={() => pick(c)} />
              ))}
              {newName === null ? (
                <Chip label='+ 새 항목' on={false} onPress={() => setNewName('')} />
              ) : (
                <View>
                  <TextInput
                    style={styles.nameInput}
                    value={newName}
                    onChangeText={setNewName}
                    maxLength={ITEM_NAME_MAX}
                    autoFocus
                    placeholder='새 항목'
                    placeholderTextColor={t.sub}
                    returnKeyType='done'
                    onSubmitEditing={confirmNew}
                    onBlur={confirmNew}
                    maxFontSizeMultiplier={MAX_SCALE}
                    accessibilityLabel='새 항목 이름'
                  />
                  <Text style={sheet.sub} maxFontSizeMultiplier={MAX_SCALE}>
                    {[...newName].length}/{ITEM_NAME_MAX}
                  </Text>
                </View>
              )}
            </ScrollView>
            {note && (
              <Text style={sheet.sub} maxFontSizeMultiplier={MAX_SCALE} accessibilityLiveRegion='polite'>
                {note}
              </Text>
            )}
            {picked && (
              <View style={styles.row}>
                <Text style={[sheet.text, styles.pickedName]} numberOfLines={1} maxFontSizeMultiplier={MAX_SCALE}>
                  {picked.name}
                </Text>
                <TextInput
                  ref={hourRef}
                  style={styles.input}
                  value={h}
                  onChangeText={(v) => setH(v.replace(/[^0-9]/g, '').slice(0, 2))}
                  keyboardType='number-pad'
                  returnKeyType='next'
                  onSubmitEditing={() => minRef.current?.focus()}
                  maxFontSizeMultiplier={MAX_SCALE}
                  accessibilityLabel='목표 시간, 시간'
                />
                <Text style={sheet.sub}>시간</Text>
                <TextInput
                  ref={minRef}
                  style={styles.input}
                  value={m}
                  onChangeText={(v) => setM(v.replace(/[^0-9]/g, '').slice(0, 2))}
                  keyboardType='number-pad'
                  returnKeyType='done'
                  onSubmitEditing={add}
                  maxFontSizeMultiplier={MAX_SCALE}
                  accessibilityLabel='목표 시간, 분'
                />
                <Text style={sheet.sub}>분</Text>
              </View>
            )}
            <TouchableOpacity
              style={[sheet.primary, (!picked || saving) && styles.off]}
              onPress={add}
              disabled={!picked || saving}
              accessibilityLabel='목표 추가'
            >
              <Text style={sheet.primaryText} maxFontSizeMultiplier={MAX_SCALE}>
                추가
              </Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.manage} onPress={() => setManaging(true)} accessibilityRole='button'>
              <Text style={sheet.sub} maxFontSizeMultiplier={MAX_SCALE}>
                항목 관리
              </Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
      <ItemManageSheet
        visible={managing}
        onClose={() => {
          setManaging(false);
          load();
        }}
      />
    </Modal>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const sheet = useSheet();
  const styles = useStyles();
  return (
    <TouchableOpacity
      style={[styles.chip, on ? styles.picked : styles.unpicked]}
      onPress={onPress}
      accessibilityRole='button'
      accessibilityState={{ selected: on }}
    >
      <Text style={sheet.text} numberOfLines={1} maxFontSizeMultiplier={MAX_SCALE}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

// [항목 관리](D12 ②): 공부 아래 내 항목 전부. 이름 바꾸기, 숨기기·꺼내기.
function ItemManageSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const sheet = useSheet();
  const styles = useStyles();
  const [items, setItems] = useState<(ItemChip & { hidden: number })[]>([]);
  const [renaming, setRenaming] = useState<ItemChip | null>(null);
  const load = useCallback(() => {
    itemsUnder(getRuntime().db, STUDY_ITEM)
      .then(setItems)
      .catch((e) => console.warn('items load failed', e));
  }, []);
  useEffect(() => {
    if (visible) load();
  }, [visible, load]);
  if (!visible) return null;
  const toggle = async (it: ItemChip & { hidden: number }) => {
    await setItemHidden(getRuntime().db, it.id, !it.hidden, Date.now()).catch((e) => console.warn('hide failed', e));
    load();
  };
  return (
    <Modal visible transparent animationType='slide' onRequestClose={onClose}>
      <Pressable style={sheet.overlay} onPress={onClose}>
        <Pressable style={[sheet.body, styles.manageBody]} onPress={() => undefined}>
          <View style={sheet.handle} />
          <Text style={sheet.header} maxFontSizeMultiplier={MAX_SCALE}>
            항목 관리
          </Text>
          <ScrollView>
            {items.length === 0 && (
              <Text style={sheet.sub} maxFontSizeMultiplier={MAX_SCALE}>
                아직 만든 항목이 없어요
              </Text>
            )}
            {items.map((it) => (
              <View key={it.id} style={styles.manageRow}>
                <Text style={[sheet.text, styles.pickedName, it.hidden ? styles.hiddenName : null]} numberOfLines={1} maxFontSizeMultiplier={MAX_SCALE}>
                  {it.name}
                </Text>
                <TouchableOpacity style={styles.manageBtn} onPress={() => setRenaming(it)} accessibilityLabel={`${it.name} 이름 바꾸기`}>
                  <Text style={sheet.sub} maxFontSizeMultiplier={MAX_SCALE}>
                    이름 바꾸기
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.manageBtn}
                  onPress={() => toggle(it)}
                  accessibilityLabel={`${it.name} ${it.hidden ? '꺼내기' : '숨기기'}`}
                >
                  <Text style={sheet.sub} maxFontSizeMultiplier={MAX_SCALE}>
                    {it.hidden ? '꺼내기' : '숨기기'}
                  </Text>
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>
        </Pressable>
      </Pressable>
      <RenameSheet
        item={renaming}
        onClose={() => setRenaming(null)}
        onDone={() => {
          setRenaming(null);
          load();
        }}
      />
    </Modal>
  );
}

// 이름 바꾸기(R10·D13): 10자, 같은 이름이면 입력 칸 아래 이유를 보이고 저장하지 않는다.
export function RenameSheet({ item, onClose, onDone }: { item: ItemChip | null; onClose: () => void; onDone: () => void }) {
  const sheet = useSheet();
  const styles = useStyles();
  const [name, setName] = useState('');
  const [why, setWhy] = useState<string | null>(null);
  useEffect(() => {
    setName(item?.name ?? '');
    setWhy(null);
  }, [item]);
  if (!item) return null;
  const save = async () => {
    try {
      const r = await renameItem(getRuntime().db, item.id, name, Date.now());
      if (r.ok) return onDone();
      setWhy(
        r.reason === 'taken' ? '이미 있는 이름이에요' : r.reason === 'taken_hidden' ? '숨긴 항목에 있어요' : r.reason === 'empty' ? '이름을 적어 주세요' : '바꿀 수 없는 항목이에요',
      );
    } catch (e) {
      console.warn('rename failed', e);
      setWhy(SAVE_FAILED_TEXT);
    }
  };
  return (
    <Modal visible transparent animationType='fade' onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Pressable style={sheet.overlay} onPress={onClose}>
          <Pressable style={sheet.body} onPress={() => undefined}>
            <Text style={sheet.header} maxFontSizeMultiplier={MAX_SCALE}>
              이름 바꾸기
            </Text>
            <TextInput
              style={styles.nameInput}
              value={name}
              onChangeText={(v) => {
                setName(v);
                setWhy(null);
              }}
              maxLength={ITEM_NAME_MAX}
              autoFocus
              returnKeyType='done'
              onSubmitEditing={save}
              maxFontSizeMultiplier={MAX_SCALE}
              accessibilityLabel='새 이름'
            />
            <Text style={sheet.sub} maxFontSizeMultiplier={MAX_SCALE} accessibilityLiveRegion='polite'>
              {why ?? `${[...name].length}/${ITEM_NAME_MAX}`}
            </Text>
            <TouchableOpacity style={sheet.primary} onPress={save} accessibilityLabel='이름 저장'>
              <Text style={sheet.primaryText} maxFontSizeMultiplier={MAX_SCALE}>
                저장
              </Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const useStyles = makeStyles((t) =>
  StyleSheet.create({
    fill: { flex: 1 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    chip: { minHeight: 48, paddingHorizontal: 14, borderRadius: 24, justifyContent: 'center', maxWidth: 200 },
    picked: { backgroundColor: t.cell, borderWidth: 2, borderColor: t.text },
    unpicked: { backgroundColor: t.cell, borderWidth: 1, borderColor: t.border },
    nameInput: {
      minHeight: 48,
      minWidth: 140,
      paddingHorizontal: 14,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: t.text,
      backgroundColor: t.cell,
      color: t.text,
      fontSize: 17,
    },
    pickedName: { flex: 1 },
    hiddenName: { color: t.sub },
    input: {
      minWidth: 52,
      minHeight: 48,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: t.text,
      backgroundColor: t.cell,
      color: t.text,
      fontSize: 17,
      textAlign: 'center',
    },
    off: { opacity: 0.5 },
    manage: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center' },
    manageBody: { maxHeight: '80%' },
    manageRow: { flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 8 },
    manageBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
  }),
);
