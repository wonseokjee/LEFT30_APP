import { create } from 'zustand';
import type { MissedRun } from '@/record/batchLogic';
import type { Answer } from '@/record/entries';
import type { MorningOffer } from '@/record/morningPlan';

// 저장 직후 토스트. 한 칸 답이면 메모를 붙일 수 있고, 놓친 시간 묶음이면 묶음 전체를 되돌린다(H6).
export type LastSaved = {
  saved: Answer[];
  previous: (Answer | null)[]; // saved와 같은 순서
  label: string; // "공부", "8칸 식사"(조사 없이, H12)
  memo: boolean;
  text?: string; // 토스트 글자를 바꿀 때(지우기: "운동 기록 지움"). 없으면 "{label} 기록"
};

interface AppState {
  // 기록 시트가 보고 있는 칸(slot_start). null이면 닫힘.
  sheetSlot: string | null;
  openSheet: (slotStart: string) => void;
  closeSheet: () => void;
  // 블록 끝 시트가 보고 있는 블록 id(UX-2 A). null이면 닫힘.
  sheetBlock: string | null;
  openBlockSheet: (blockId: string) => void;
  closeBlockSheet: () => void;
  // 타이머 끝 시트가 보고 있는 세션(entry id, T5). 정한 끝에 닿았을 때.
  sheetTimer: string | null;
  openTimerSheet: (entryId: string) => void;
  closeTimerSheet: () => void;
  // 놓친 칸 묶음 시트(UX-3). 칸·블록 끝 시트가 먼저다.
  sheetBatch: MissedRun | null;
  openBatchSheet: (run: MissedRun) => void;
  closeBatchSheet: () => void;
  // 아침 계획 제안(E1). 다른 시트가 모두 닫힌 뒤 보인다.
  sheetMorning: MorningOffer | null;
  openMorningSheet: (offer: MorningOffer) => void;
  closeMorningSheet: () => void;
  // 목표 추가 시트를 열어 달라는 요청(아침 제안 [새로 짜기], 홈 "오늘 계획 없음", D4). 할 일 탭이 받아 연다.
  goalAdd: boolean;
  openGoalAdd: () => void;
  closeGoalAdd: () => void;
  // 블록이 바뀔 때마다 올린다. Home·Todo가 다시 읽는다.
  blockVersion: number;
  bumpBlocks: () => void;
  // 저장 직후 토스트(메모 추가·되돌리기)
  lastSaved: LastSaved | null;
  setLastSaved: (saved: LastSaved | null) => void;
  // 동기화가 refresh까지 실패했다. 큐는 보존되고 로그인하면 이어서 보낸다.
  needsLogin: boolean;
  setNeedsLogin: (value: boolean) => void;
  // 서버 기록을 내려받는 중(W2 복원). "기록을 불러오는 중" 한 줄을 띄운다.
  restoring: boolean;
  setRestoring: (value: boolean) => void;
}

export const useAppStore = create<AppState>((set) => ({
  sheetSlot: null,
  openSheet: (slotStart) => set({ sheetSlot: slotStart }),
  closeSheet: () => set({ sheetSlot: null }),
  sheetBlock: null,
  openBlockSheet: (blockId) => set({ sheetBlock: blockId }),
  closeBlockSheet: () => set({ sheetBlock: null }),
  sheetTimer: null,
  openTimerSheet: (entryId) => set({ sheetTimer: entryId }),
  closeTimerSheet: () => set({ sheetTimer: null }),
  sheetBatch: null,
  openBatchSheet: (run) => set({ sheetBatch: run }),
  closeBatchSheet: () => set({ sheetBatch: null }),
  sheetMorning: null,
  openMorningSheet: (offer) => set({ sheetMorning: offer }),
  closeMorningSheet: () => set({ sheetMorning: null }),
  goalAdd: false,
  openGoalAdd: () => set({ goalAdd: true }),
  closeGoalAdd: () => set({ goalAdd: false }),
  blockVersion: 0,
  bumpBlocks: () => set((s) => ({ blockVersion: s.blockVersion + 1 })),
  lastSaved: null,
  setLastSaved: (saved) => set({ lastSaved: saved }),
  needsLogin: false,
  setNeedsLogin: (value) => set({ needsLogin: value }),
  restoring: false,
  setRestoring: (value) => set({ restoring: value }),
}));
