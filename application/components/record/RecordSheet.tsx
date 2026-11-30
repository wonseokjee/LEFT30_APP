import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '@/components/ui/Text';
import { useRouter, useSegments } from 'expo-router';

import { ANSWER_ITEMS, SYSTEM_ITEMS, type BlockRow, type Db } from '@/db/types';
import { getBlock, tzAt } from '@/db/records';
import { answerAt, continueCandidate, coveredSlots, deleteAnswer, freeParts, saveEntry, type Answer, type Candidate } from '@/record/entries';
import AnswerGrid from './AnswerGrid';
import { logPingAnswered } from '@/scheduler/pingEvents';
import { deferRun, fillRun, type MissedRun } from '@/record/batchLogic';
import { acceptSame, type MorningOffer } from '@/record/morningPlan';
import { offersContinue } from '@/record/history';
import { goalTime } from '@/components/todo/GoalSection';
import { answerBlock, extendBlock } from '@/record/blockLogic';
import { deviceTz, SLOT_MS } from '@/lib/localTime';
import { readPause, readQuiet } from '@/scheduler/scheduler';
import {
  dayPrefix,
  emptySlotBefore,
  hhmm,
  lastEndedSlot,
  slotRangeLabel,
  sourceFor,
} from '@/record/recordLogic';
import { afterBlockChange, getRuntime, rescheduleNow, syncNow } from '@/runtime/appRuntime';
import { useAppStore } from '@/store/appStore';

import TimerEndSheet from '@/components/timer/TimerEndSheet';

const MAX_SCALE = 1.3;
import { SAVE_FAILED_TEXT } from './texts';
import { makeStyles } from '@/theme/theme';


// 기록 시트의 모드(eng D1): 칸 기록(sheetSlot), 타이머 끝(sheetTimer, T5), 계획 블록 끝(sheetBlock, UX-2 A),
// 놓친 칸 묶음(sheetBatch, UX-3), 아침 계획. 이 순서로 먼저 연다.
export default function RecordSheet() {
  const sheetSlot = useAppStore((s) => s.sheetSlot);
  const sheetBlock = useAppStore((s) => s.sheetBlock);
  const sheetTimer = useAppStore((s) => s.sheetTimer);
  const sheetBatch = useAppStore((s) => s.sheetBatch);
  const sheetMorning = useAppStore((s) => s.sheetMorning);
  // 로그인·온보딩 화면 위에는 그리지 않는다(앱에 들어가면 그때 보인다). 포그라운드 처리는 로그인 전에도 돈다.
  const segments = useSegments();
  if (segments[0] === '(login)' || segments[0] === '(onboarding)') return null;
  if (!sheetSlot && sheetTimer) return <TimerEndSheet entryId={sheetTimer} />;
  if (!sheetSlot && sheetBlock) return <BlockEndSheet blockId={sheetBlock} />;
  if (!sheetSlot && sheetBatch) return <BatchSheet run={sheetBatch} />;
  if (!sheetSlot && sheetMorning) return <MorningSheet offer={sheetMorning} />;
  return <SlotSheet />;
}

/*
 * 아침 계획 제안(재출시 설계 E1):
 *   오늘 계획
 *   TOEIC 1h · 공부 2h           ← 어제 목표 줄(없으면 어제 타이머 공부, R11)
 *   [어제와 동일]
 *   [새로 짜기]                  ← 할 일 탭의 목표 추가 시트(D4)
 * 어제 값이 없으면 바로 할 일 탭 추가 시트. 바깥을 누르면 닫히고 그날은 다시 묻지 않는다.
 */
function MorningSheet({ offer }: { offer: MorningOffer }) {
  const styles = useStyles();
  const close = useAppStore((s) => s.closeMorningSheet);
  const openGoalAdd = useAppStore((s) => s.openGoalAdd);
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const done = () => {
    close();
    useAppStore.getState().bumpBlocks();
    void syncNow();
  };
  // [새로 짜기]: 할 일 탭을 열고 목표 추가 시트를 띄운다(D4).
  const custom = () => {
    close();
    openGoalAdd();
    router.navigate('/(tabs)/todo');
  };
  useEffect(() => {
    if (offer.kind === 'new') custom();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offer.kind]);

  if (offer.kind === 'new') return null;
  const summary = offer.goals.map((g) => `${g.name} ${goalTime(g.target_minutes)}`).join(' · ');
  const same = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await acceptSame(getRuntime().db, offer, new Date());
      done();
    } catch (e) {
      console.warn('morning plan failed', e);
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible transparent animationType='slide' onRequestClose={close}>
      <Pressable style={styles.overlay} onPress={close}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <View style={styles.handle} />
          <Text style={styles.header} maxFontSizeMultiplier={MAX_SCALE}>
            오늘 계획
          </Text>
          <Text style={styles.summary} maxFontSizeMultiplier={MAX_SCALE}>
            {summary}
          </Text>
          {failed && (
            <Text style={styles.error} maxFontSizeMultiplier={MAX_SCALE}>
              {SAVE_FAILED_TEXT}
            </Text>
          )}
          <TouchableOpacity style={[styles.endButton, { marginBottom: 8 }]} onPress={same} accessibilityLabel='어제와 동일'>
            <Text style={styles.cellText} maxFontSizeMultiplier={MAX_SCALE}>
              어제와 동일
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.endButton} onPress={custom} accessibilityLabel='새로 짜기'>
            <Text style={styles.cellText} maxFontSizeMultiplier={MAX_SCALE}>
              새로 짜기
            </Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/*
 * 놓친 칸 묶음(UX-3, CP-1):
 *   13:00–18:00 비어 있어요 (10칸)
 *   [계획대로 · 일]  또는  [그대로 계속 · TOEIC]   ← 묶음 전체를 같은 값으로(강조 채움 하나, H9)
 *   [알림 답 7칸]                                  ← 기록 시트와 같은 부품(H1)
 *   ─────────────
 *   중간에 바뀌었어요  따로 채울게요                ← 닫고 같은 칸은 다시 묻지 않음(시간표에서 채움)
 * 바깥을 누르면 그냥 닫힌다(다음에 앱을 열 때 다시 묻는다).
 */
function BatchSheet({ run }: { run: MissedRun }) {
  const styles = useStyles();
  const close = useAppStore((s) => s.closeBatchSheet);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const act = async (fn: () => Promise<void>) => {
    if (saving) return;
    setSaving(true);
    try {
      await fn();
      setFailed(false);
      close();
      useAppStore.getState().bumpBlocks();
      void rescheduleNow();
      void syncNow();
    } catch (e) {
      console.warn('batch fill failed', e);
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };
  const fill = (itemId: string, name: string) =>
    act(async () => {
      const saved = await fillRun(getRuntime().db, run, itemId, new Date());
      // H6: 한 칸 답과 같은 자리·모양으로 "8칸 식사 기록 · 되돌리기"
      if (saved.length > 0) {
        useAppStore
          .getState()
          .setLastSaved({ saved, previous: saved.map(() => null), label: `${saved.length}칸 ${name}`, memo: false });
      }
    });
  const first = new Date(run.slots[0]);
  const end = new Date(Date.parse(run.slots[run.slots.length - 1]) + SLOT_MS);
  const top = run.plan ?? run.previous;
  const topLabel = run.plan ? '계획대로' : '그대로 계속';
  const count = run.slots.length;

  return (
    <Modal visible transparent animationType='slide' onRequestClose={close}>
      <Pressable style={styles.overlay} onPress={close}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <View style={styles.handle} />
          <Text style={styles.header} maxFontSizeMultiplier={MAX_SCALE}>
            {dayPrefix(run.slots[0], new Date(), run.tz)}
            {hhmm(first, run.tz)}–{hhmm(end, run.tz)} 비어 있어요 ({count}칸)
          </Text>
          {failed && (
            <Text style={styles.error} maxFontSizeMultiplier={MAX_SCALE}>
              {SAVE_FAILED_TEXT}
            </Text>
          )}
          {top && (
            <TouchableOpacity
              style={styles.continueButton}
              onPress={() => fill(top.item_id, top.name)}
              accessibilityLabel={`${topLabel}, ${count}칸 모두 ${top.name} 기록`}
            >
              <Text style={styles.continueText} maxFontSizeMultiplier={MAX_SCALE} numberOfLines={1}>
                {topLabel} · {top.name}
              </Text>
            </TouchableOpacity>
          )}
          <AnswerGrid onPick={fill} labelFor={(name) => `${count}칸 모두 ${name} 기록`} />
          <View style={styles.divider} />
          <TouchableOpacity
            style={styles.emptyRow}
            onPress={() => act(() => deferRun(getRuntime().db, run, new Date()))}
            accessibilityLabel='중간에 바뀌었어요, 따로 채울게요'
          >
            <Text style={styles.emptyText} maxFontSizeMultiplier={MAX_SCALE}>
              중간에 바뀌었어요
            </Text>
            <Text style={styles.emptyAction} maxFontSizeMultiplier={MAX_SCALE}>
              따로 채울게요
            </Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/*
 * 블록 끝 시트 A(UX-2):
 *   업무 13:30–15:30 끝
 *   [업무 30분 더]        ← 블록 카테고리 색
 *   [여기서 끝]
 *   ─────────────
 *   중간에 다른 걸 했어요  고치기   → 블록 칸을 채운 뒤 Timetable로
 * 바깥을 누르면 답 없이 닫힌다(다음 30분 알림 시각에 no_answer).
 */
function BlockEndSheet({ blockId }: { blockId: string }) {
  const styles = useStyles();
  const close = useAppStore((s) => s.closeBlockSheet);
  const router = useRouter();
  const [block, setBlock] = useState<BlockRow | null>(null);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    getBlock(getRuntime().db, blockId)
      .then((b) => {
        // 이미 끝났거나 지운 블록이면 띄우지 않는다.
        if (!b || b.deleted || b.state === 'ended' || b.state === 'cancelled') close();
        else {
          setBlock(b);
          getRuntime()
            .db.first<{ name: string }>('SELECT name FROM item WHERE id = ?', [b.item_id])
            .then((r) => setName(r?.name ?? b.title ?? ''))
            .catch(() => setName(b.title ?? ''));
        }
      })
      .catch((e) => console.warn('block sheet load failed', e));
  }, [blockId, close]);

  if (!block || block.id !== blockId) return null;
  const label = name;

  const act = async (fn: () => Promise<unknown>, after?: () => void) => {
    if (saving) return;
    setSaving(true);
    try {
      await fn();
      setFailed(false);
      close();
      after?.();
      void afterBlockChange();
    } catch (e) {
      console.warn('block end failed', e);
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };
  const quiet = () => readQuiet(getRuntime().db);

  return (
    <Modal visible transparent animationType='slide' onRequestClose={close}>
      <Pressable style={styles.overlay} onPress={close}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <View style={styles.handle} />
          <Text style={styles.header} maxFontSizeMultiplier={MAX_SCALE}>
            {label} {hhmm(new Date(block.start_at), block.tz)}–{hhmm(new Date(block.end_at), block.tz)} 끝
          </Text>
          {failed && (
            <Text style={styles.error} maxFontSizeMultiplier={MAX_SCALE}>
              {SAVE_FAILED_TEXT}
            </Text>
          )}
          <TouchableOpacity
            style={styles.continueButton}
            onPress={() => act(async () => extendBlock(getRuntime().db, block, new Date(), await quiet()))}
            accessibilityLabel={`${label} 30분 더`}
          >
            <Text style={styles.continueText} maxFontSizeMultiplier={MAX_SCALE}>
              {label} 30분 더
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.endButton}
            onPress={() => act(() => answerBlock(getRuntime().db, block, new Date()))}
            accessibilityLabel='여기서 끝'
          >
            <Text style={styles.cellText} maxFontSizeMultiplier={MAX_SCALE}>
              여기서 끝
            </Text>
          </TouchableOpacity>
          <View style={styles.divider} />
          <TouchableOpacity
            style={styles.emptyRow}
            onPress={() =>
              act(
                () => answerBlock(getRuntime().db, block, new Date()),
                () => router.navigate('/(tabs)/plan'),
              )
            }
            accessibilityLabel='중간에 다른 걸 했어요, 시간표에서 고치기'
          >
            <Text style={styles.emptyText} maxFontSizeMultiplier={MAX_SCALE}>
              중간에 다른 걸 했어요
            </Text>
            <Text style={styles.emptyAction} maxFontSizeMultiplier={MAX_SCALE}>
              고치기
            </Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/*
 * 기록 시트(left30-visual.md 4.3e, 디자인 리뷰 D4): 칸을 누르면 바로 저장하고 닫힌다. 확인 버튼은 없다.
 *   14:12–14:30 지금 칸            ← 실제로 저장될 시각(타이머가 덮은 부분을 뺌, H4)
 *   지금: TOEIC                    ← 고칠 때 답이 공부 아래 항목이면(H5)
 *   [ 그대로 계속 · 공부 ]          ← 강조 채움 하나(H9). 고칠 때는 없음(H5)
 *   [일][공부][운동][식사]
 *   [이동][쉼][기타][   ]           ← 지금 답은 2dp 테두리(H5·H9)
 *   ─────────────
 *   13:30 칸이 비어 있어요   채우기
 * 칸 전체가 타이머로 덮였으면 7칸 대신 "이 시간은 이미 기록됐어요 · TOEIC" + [닫기](H4).
 * 제목·7칸은 바로 그리고 [그대로 계속]·빈 칸 줄은 읽은 뒤 채운다. 못 읽으면 그 자리만 비운다(H7).
 */
type Loaded = {
  slotStart: string;
  tz: string;
  existing: Answer | null;
  existingName: string | null; // 지금 답이 7칸이 아닌 항목(공부 아래)이면 그 이름
  candidate: Candidate | null;
  emptyBefore: string | null;
  parts: [number, number][] | null; // 저장될 조각. 빈 배열 = 칸 전체가 덮임
  coveredBy: string | null;
};

function SlotSheet() {
  const styles = useStyles();
  const sheetSlot = useAppStore((s) => s.sheetSlot);
  const openSheet = useAppStore((s) => s.openSheet);
  const closeSheet = useAppStore((s) => s.closeSheet);
  const setLastSaved = useAppStore((s) => s.setLastSaved);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [saving, setSaving] = useState(false);
  // 저장 실패 시 한 줄 안내(eng review D5). 다른 칸을 열거나 저장에 성공하면 사라진다.
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    setSaveFailed(false);
    setLoaded(null);
    if (!sheetSlot) return;
    let cancelled = false;
    (async () => {
      const { db } = getRuntime();
      const start = Date.parse(sheetSlot);
      const tz = await tzAt(db, new Date(start), deviceTz());
      const before = [1, 2].map((k) => new Date(start - k * SLOT_MS).toISOString());
      const existing = await answerAt(db, sheetSlot);
      const existingName =
        existing && !ANSWER_ITEMS.includes(existing.item_id as never)
          ? ((await db.first<{ name: string }>('SELECT name FROM item WHERE id = ?', [existing.item_id]))?.name ?? null)
          : null;
      const parts = await freeParts(db, sheetSlot);
      const coveredBy = parts.length === 0 ? await timerNameAt(db, start) : null;
      // 그저께보다 전 칸은 그 칸만 고친다(이어하기 제안 없음, eng 7 R40·CEO 5 D12).
      const candidate = existing || !offersContinue(sheetSlot, new Date(), tz) ? null : await continueCandidate(db, sheetSlot);
      const filled = await coveredSlots(db, before);
      const quiet = await readQuiet(db);
      const pause = await readPause(db);
      if (cancelled) return;
      setLoaded({
        slotStart: sheetSlot,
        tz,
        existing,
        existingName,
        candidate,
        parts,
        coveredBy,
        emptyBefore: emptySlotBefore({ slotStart: sheetSlot, now: new Date(), filled, quiet, tz, pause }),
      });
    })().catch((e) => console.warn('record sheet load failed', e));
    return () => {
      cancelled = true;
    };
  }, [sheetSlot]);

  if (!sheetSlot) return null;
  const ready = loaded && loaded.slotStart === sheetSlot ? loaded : null;
  const tz = ready?.tz ?? deviceTz();

  const choose = async (itemId: string, name: string, continued: boolean) => {
    if (saving) return;
    setSaving(true);
    try {
      const db = getRuntime().db;
      const now = new Date();
      const existing = ready ? ready.existing : await answerAt(db, sheetSlot);
      const answer: Answer = {
        slot_start: sheetSlot,
        tz: ready?.tz ?? (await tzAt(db, new Date(sheetSlot), deviceTz())),
        item_id: itemId,
        note: existing?.note ?? null,
        source: sourceFor(sheetSlot, now, existing, continued),
        updated_at: now.getTime(),
      };
      const saved = await saveEntry(db, [answer], now.getTime());
      setSaveFailed(false);
      closeSheet();
      if (saved.length === 0) {
        // 그사이 타이머가 칸 전체를 덮었다: 저장할 곳이 없다(R24).
        void rescheduleNow();
        return;
      }
      // S1-COUNT: 답한 시간대를 센다. 처음 기록할 때만(고치기는 세지 않음).
      if (!existing) await logPingAnswered(db, sheetSlot, answer.source, now, itemId);
      setLastSaved({ saved: [answer], previous: [existing], label: name, memo: true });
      // 다음 칸 맥락 문구가 바뀔 수 있다. 동기화는 토스트가 닫힌 뒤(되돌리기 기회를 준 뒤) 한다.
      void rescheduleNow();
    } catch (e) {
      console.warn('save answer failed', e);
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  };

  // [지우기]: 이미 기록한 칸만. 지운 뒤 토스트 "운동 기록 지움 · 되돌리기"(되돌리면 지운 답을 다시 씀).
  const remove = async () => {
    const existing = ready?.existing;
    if (saving || !existing) return;
    setSaving(true);
    try {
      await deleteAnswer(getRuntime().db, sheetSlot);
      setSaveFailed(false);
      closeSheet();
      const name = ready?.existingName ?? SYSTEM_ITEMS.find((i) => i.id === existing.item_id)?.name ?? '';
      setLastSaved({ saved: [existing], previous: [existing], label: name, memo: false, text: `${name} 기록 지움` });
      void rescheduleNow();
    } catch (e) {
      console.warn('delete answer failed', e);
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  };

  const isNow = sheetSlot === lastEndedSlot(new Date(), tz);
  const parts = ready?.parts ?? null;
  const covered = parts !== null && parts.length === 0;
  const title =
    parts && parts.length > 0
      ? `${hhmm(new Date(parts[0][0]), tz)}–${hhmm(new Date(parts[parts.length - 1][1]), tz)}`
      : slotRangeLabel(sheetSlot, tz);
  const candidate = ready?.candidate ?? null;
  const emptyBefore = ready?.emptyBefore ?? null;

  return (
    <Modal visible transparent animationType='slide' onRequestClose={closeSheet}>
      <Pressable style={styles.overlay} onPress={closeSheet}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <View style={styles.handle} />
          <Text style={styles.header} maxFontSizeMultiplier={MAX_SCALE}>
            {dayPrefix(sheetSlot, new Date(), tz)}
            {title}
            {isNow ? ' 지금 칸' : ''}
          </Text>
          {ready?.existingName && (
            <Text style={styles.nowLine} maxFontSizeMultiplier={MAX_SCALE}>
              지금: {ready.existingName}
            </Text>
          )}
          {saveFailed && (
            <Text style={styles.error} maxFontSizeMultiplier={MAX_SCALE}>
              {SAVE_FAILED_TEXT}
            </Text>
          )}

          {covered ? (
            <>
              <Text style={styles.summary} maxFontSizeMultiplier={MAX_SCALE}>
                이 시간은 이미 기록됐어요{ready?.coveredBy ? ` · ${ready.coveredBy}` : ''}
              </Text>
              <TouchableOpacity style={styles.endButton} onPress={closeSheet} accessibilityLabel='닫기'>
                <Text style={styles.cellText} maxFontSizeMultiplier={MAX_SCALE}>
                  닫기
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              {candidate && (
                <TouchableOpacity
                  style={styles.continueButton}
                  onPress={() => choose(candidate.item_id, candidate.name, true)}
                  accessibilityLabel={`그대로 계속, ${candidate.name} 기록`}
                >
                  <Text style={styles.continueText} maxFontSizeMultiplier={MAX_SCALE} numberOfLines={1}>
                    그대로 계속 · {candidate.name}
                  </Text>
                </TouchableOpacity>
              )}
              <AnswerGrid selected={ready?.existing?.item_id ?? null} onPick={(id, name) => choose(id, name, false)} />
              {ready?.existing && (
                <TouchableOpacity style={styles.delete} onPress={remove} accessibilityRole='button' accessibilityLabel='이 칸 기록 지우기'>
                  <Text style={styles.deleteText} maxFontSizeMultiplier={MAX_SCALE}>
                    지우기
                  </Text>
                </TouchableOpacity>
              )}
            </>
          )}

          {emptyBefore && (
            <>
              <View style={styles.divider} />
              <TouchableOpacity
                style={styles.emptyRow}
                onPress={() => openSheet(emptyBefore)}
                accessibilityLabel={`${hhmm(new Date(emptyBefore), tz)} 칸 채우기`}
              >
                <Text style={styles.emptyText} maxFontSizeMultiplier={MAX_SCALE}>
                  {hhmm(new Date(emptyBefore), tz)} 칸이 비어 있어요
                </Text>
                <Text style={styles.emptyAction} maxFontSizeMultiplier={MAX_SCALE}>
                  채우기
                </Text>
              </TouchableOpacity>
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// 그 시각을 덮은 타이머 세션의 항목 이름(H4 "이미 기록됐어요 · TOEIC").
async function timerNameAt(db: Db, at: number): Promise<string | null> {
  const row = await db.first<{ name: string }>(
    `SELECT i.name FROM entry e JOIN item i ON i.id = e.item_id
     WHERE e.deleted = 0 AND e.how IN ('stopwatch', 'pomodoro', 'timer') AND e.start_at <= ? AND (e.end_at IS NULL OR e.end_at > ?)
     ORDER BY e.start_at DESC LIMIT 1`,
    [at + SLOT_MS - 1, at],
  );
  return row?.name ?? null;
}

const useStyles = makeStyles((t) => StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: t.overlay,
  },
  sheet: {
    backgroundColor: t.sheet,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 24,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: t.line,
    marginBottom: 12,
  },
  header: {
    color: t.text,
    fontSize: 16,
    marginBottom: 12,
  },
  summary: {
    color: t.sub,
    fontSize: 15,
    marginBottom: 16,
  },
  error: {
    color: t.sub,
    fontSize: 13,
    marginTop: -4,
    marginBottom: 12,
  },
  continueButton: {
    minHeight: 56,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    paddingHorizontal: 16,
    backgroundColor: t.acc,
  },
  continueText: {
    fontSize: 17,
    color: t.onAcc,
  },
  nowLine: {
    color: t.sub,
    fontSize: 14,
    marginTop: -8,
    marginBottom: 12,
  },
  endButton: {
    minHeight: 56,
    borderRadius: 8,
    backgroundColor: t.cell,
    justifyContent: 'center',
    alignItems: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 8,
  },
  cell: {
    width: '32%',
    minHeight: 56,
    borderRadius: 8,
    backgroundColor: t.cell,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  cellText: {
    color: t.text,
    fontSize: 16,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: t.line,
    marginTop: 16,
  },
  emptyRow: {
    minHeight: 48,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  emptyText: {
    color: t.sub,
    fontSize: 13,
  },
  emptyAction: {
    color: t.text,
    fontSize: 13,
  },
  // [지우기]: 계획 수정 시트와 같은 모양(밑줄 글자)
  delete: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  deleteText: { color: t.sub, fontSize: 15, textDecorationLine: 'underline' },
}));
