// 앱 로직이 쓰는 SQLite 최소 인터페이스.
// 앱은 expo-sqlite(expoDb.ts), 테스트는 node:sqlite(test/nodeDb.ts)로 구현한다.

export type SqlValue = string | number | null;

export interface Db {
  exec(sql: string): Promise<void>;
  run(
    sql: string,
    params?: SqlValue[],
  ): Promise<{ changes: number; lastInsertRowId: number }>;
  all<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
  first<T>(sql: string, params?: SqlValue[]): Promise<T | null>;
  // 같은 연결의 트랜잭션. 끝날 때까지 다른 호출은 기다린다(db/serial.ts). 안의 쿼리는 반드시 tx로 실행한다.
  transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T>;
}

export const CATEGORIES = [
  'sleep',
  'rest',
  'exercise',
  'relationship',
  'self_dev',
  'work',
] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABEL: Record<Category, string> = {
  sleep: '수면',
  rest: '휴식',
  exercise: '운동',
  relationship: '관계',
  self_dev: '자기개발',
  work: '업무',
};

// declared: 집중 블록 칸, 계획 블록 끝에서 확인한 칸. batch: 놓친 칸 묶어서 채우기.
export type SlotSource = 'answered' | 'continued' | 'late' | 'inferred' | 'declared' | 'batch';

// 서버 event.entity의 EVENT_TYPES와 같다.
export type EventType =
  | 'ping_scheduled'
  | 'ping_displayed'
  | 'ping_answered'
  | 'perm_state'
  | 'plan_set'
  | 'plan_vs_actual_viewed'
  | 'evening_summary_tapped'
  | 'feedback'
  | 'schedule_extended'
  | 'schedule_coverage'
  | 'sync_rejected'
  | 'local_migration_failed'
  | 'pause_set'
  | 'block_started'
  | 'block_ended'
  | 'batch_filled'
  | 'plan_block_set';

export type SlotRow = {
  slot_start: string; // UTC ISO (toISOString)
  tz: string;
  category: Category;
  note: string | null;
  source: SlotSource;
  answered_at: string | null;
  client_updated_at: string;
};

export type PlanRow = {
  local_date: string;
  category: Category;
  target_minutes: number;
  client_updated_at: string;
};

// 서버 block.entity와 같다. 상태 기계는 server/src/Entity/block.entity.ts 참고.
export type BlockKind = 'focus' | 'plan';
export type BlockState = 'planned' | 'active' | 'awaiting' | 'ended' | 'cancelled';
export type BlockEndHow = 'answer' | 'extend' | 'end_now' | 'no_answer' | 'checked';

export type BlockRow = {
  id: string;
  kind: BlockKind;
  category: Category;
  title: string | null;
  start_at: string; // UTC ISO
  end_at: string; // UTC ISO
  tz: string;
  state: BlockState;
  ended_how: BlockEndHow | null;
  deleted: boolean;
  client_updated_at: string;
};

/*
 * v3 저장 구조(타이머 개편 eng 리뷰 2 R7, eng 리뷰 3 R8·R14). 시각은 모두 UTC 밀리초 정수.
 * 카테고리와 세부 항목은 item 한 표: 카테고리는 parent_id가 NULL, 세부 항목은 카테고리 id를 가리킨다.
 */
/*
 * 기본 항목 = 알림 답 7칸(타이머 개편 eng 리뷰 5 확정 설계, T7'). 이 순서가 기록 시트 7칸·홈 줄 순서다.
 * 모두 맨 위 항목(parent_id NULL)이고 id는 모든 기기에서 같다. 사용자 항목은 공부(focus) 아래에만 생긴다.
 * focus는 옛 이름 '집중'을 '공부'로 바꾼 것(R27). 옛 DB의 이름·새 항목(work·meal·move)은 v5 이전(T16)이 맞춘다.
 * 이미 배포한 v3 이전은 이 목록이 아니라 schema.ts의 얼린 사본(V3_ITEMS)을 쓴다.
 */
export const SYSTEM_ITEMS = [
  { id: 'work', name: '일', hidden: false },
  { id: 'focus', name: '공부', hidden: false },
  { id: 'exercise', name: '운동', hidden: false },
  { id: 'meal', name: '식사', hidden: false },
  { id: 'move', name: '이동', hidden: false },
  { id: 'rest', name: '쉼', hidden: false },
  { id: 'other', name: '기타', hidden: false },
] as const;
export type SystemItemId = (typeof SYSTEM_ITEMS)[number]['id'];

// 알림 답 7칸(1~7번 칸 순서).
export const ANSWER_ITEMS: readonly SystemItemId[] = SYSTEM_ITEMS.map((i) => i.id);

// 공부 = 타이머가 늘 쓰는 항목이자 사용자 항목의 부모(디자인 리뷰 4 H2, eng 5 R27).
export const STUDY_ITEM: SystemItemId = 'focus';
export const STUDY_NAME: string = SYSTEM_ITEMS.find((i) => i.id === STUDY_ITEM)!.name;

// v5에서 다른 항목으로 합치고 지우는 옛 기본 항목(sleep → 쉼, relationship → 기타). 지우기 전까지 DB에 남아 있다.
export const LEGACY_ITEM: Record<string, SystemItemId> = { sleep: 'rest', relationship: 'other' };
export const LEGACY_ITEM_NAME: Record<string, string> = { sleep: '수면', relationship: '관계' };

// 기본 항목 id 전부(지금 목록 + 아직 지우지 않은 옛 항목). 탈퇴 지우기가 남기는 것.
export const BUILTIN_ITEM_IDS: readonly string[] = [...ANSWER_ITEMS, ...Object.keys(LEGACY_ITEM)];

// F2: 옛 slot 카테고리·옛 알림 버튼 값 → 기본 항목(쓰기용, eng 5).
export const CATEGORY_ITEM: Record<Category, SystemItemId> = {
  work: 'work',
  self_dev: 'focus',
  exercise: 'exercise',
  rest: 'rest',
  sleep: 'rest',
  relationship: 'other',
};

// T9 전 홈 막대 목표(eng 5 R29): 옛 plan·할 일 블록 중 업무·자기개발만 공부 줄 목표로 센다. 나머지는 그리지 않는다.
export const GOAL_ITEM: Partial<Record<Category, SystemItemId>> = { work: 'focus', self_dev: 'focus' };

export type ItemRow = {
  id: string; // 기본 항목은 SystemItemId, 사용자 항목은 uuid v7
  parent_id: string | null;
  name: string;
  hidden: number; // 0 | 1
  updated_at: number;
};

// 기록 방식: 옛 출처 값 + 타이머 방식(eng 리뷰 3 R14). inferred는 옛 자료에만 있다.
export const TIMER_HOWS = ['stopwatch', 'pomodoro', 'timer'] as const;
export type TimerKind = (typeof TIMER_HOWS)[number];
export type EntryHow = SlotSource | TimerKind;

export type EntryRow = {
  id: string; // uuid v7
  item_id: string;
  how: EntryHow;
  start_at: number;
  end_at: number | null; // null = 진행 중(동시에 하나)
  planned_end_at: number | null; // 타이머만
  tz: string;
  note: string | null;
  deleted: number; // 0 | 1
  updated_at: number;
};

export type PauseRow = { entry_id: string; start_at: number; end_at: number | null };

// 뽀모도로 세션의 구간 설정(v4). 한 바퀴 = 집중 + 휴식, 마지막 바퀴도 휴식까지.
export type PomodoroRow = { entry_id: string; focus_min: number; break_min: number; rounds: number };

export type GoalRow = {
  local_date: string; // YYYY-MM-DD
  item_id: string;
  target_minutes: number;
  position: number;
  updated_at: number;
};

export type EventRow = {
  id: string;
  type: EventType;
  ts: string;
  props: Record<string, unknown> | null;
};
