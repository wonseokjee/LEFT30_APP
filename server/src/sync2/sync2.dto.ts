import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { SLOT_SOURCES } from '../Entity/slot.entity';
import {
  BLOCK_END_HOWS,
  BLOCK_STATES,
  BLOCK_TITLE_MAX,
} from '../Entity/block.entity';

/*
 * W2 기록 동기화 계약(docs/designs/left30-sync-w2.md 3.3). 앱 sync2 모듈과 함께 고친다.
 *
 * 요청:  POST /sync2/{items,entries,goals,blocks}  { items: Doc[] }   ≤ 500건, 본문 ≤ 1MB(넘으면 413)
 * 응답:  { accepted: qid[], rejected: { qid, reason }[] }   항상 200
 *
 * qid는 앱이 배치 안에서 붙이는 번호다(배치 안 위치). 시각은 모두 정수 ms.
 * deleted=true인 문서(지우기 표시)는 키와 updated_at만 있으면 된다. 나머지 열은 deleted=false일 때만 검증한다.
 * updated_at은 앱 행의 시각이고 서버는 client_updated_at으로 둔다(LWW: 더 클 때만 덮어씀).
 */

// 앱 db/types.ts의 EntryHow(칸 출처 + 타이머 종류).
export const ENTRY_HOWS = [
  ...SLOT_SOURCES,
  'stopwatch',
  'pomodoro',
  'timer',
] as const;

export const ID_MAX = 64;
export const ITEM_NAME_MAX = 50;
export const NOTE_MAX = 1000;
// 2000-01-01 ~ 2100-01-01 (ms). 정수 ms가 아닌 값(초 단위 실수 등)을 걸러낸다.
const MS_MIN = 946684800000;
const MS_MAX = 4102444800000;

type Raw = Record<string, unknown>;
const live = (o: Raw) => o.deleted !== true;
// 지운 문서가 아니고 그 열에 값이 있을 때만 검증한다(빈 값 허용 열).
const liveSet = (field: string) => (o: Raw) =>
  live(o) && o[field] !== null && o[field] !== undefined;

class DocBase {
  @IsInt()
  qid: number;

  @IsBoolean()
  deleted: boolean;

  @IsInt()
  @Min(MS_MIN)
  @Max(MS_MAX)
  updated_at: number;
}

export class ItemDoc extends DocBase {
  @IsString()
  @MaxLength(ID_MAX)
  id: string;

  @ValidateIf(liveSet('parent_id'))
  @IsString()
  @MaxLength(ID_MAX)
  parent_id: string | null;

  @ValidateIf(live)
  @IsString()
  @MaxLength(ITEM_NAME_MAX)
  name: string;

  @ValidateIf(live)
  @IsBoolean()
  hidden: boolean;
}

export class PauseDoc {
  start_at: number;
  end_at: number | null;
}

export class PomodoroDoc {
  focus_min: number;
  break_min: number;
  rounds: number;
}

export class EntryDoc extends DocBase {
  @IsString()
  @MaxLength(ID_MAX)
  id: string;

  @ValidateIf(live)
  @IsString()
  @MaxLength(ID_MAX)
  item_id: string;

  @ValidateIf(live)
  @IsIn(ENTRY_HOWS)
  how: string;

  @ValidateIf(live)
  @IsInt()
  @Min(MS_MIN)
  @Max(MS_MAX)
  start_at: number;

  @ValidateIf(liveSet('end_at'))
  @IsInt()
  @Min(MS_MIN)
  @Max(MS_MAX)
  end_at: number | null;

  @ValidateIf(liveSet('planned_end_at'))
  @IsInt()
  @Min(MS_MIN)
  @Max(MS_MAX)
  planned_end_at: number | null;

  @ValidateIf(live)
  @IsString()
  @MaxLength(64)
  tz: string;

  @ValidateIf(liveSet('note'))
  @IsString()
  @MaxLength(NOTE_MAX)
  note?: string | null;

  // 모양은 entryShapeError가 본다(중첩 class-validator보다 짧다).
  @IsOptional()
  pauses?: PauseDoc[];

  @IsOptional()
  pomodoro?: PomodoroDoc | null;
}

export class GoalDoc extends DocBase {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  local_date: string;

  @IsString()
  @MaxLength(ID_MAX)
  item_id: string;

  @ValidateIf(live)
  @IsInt()
  @Min(1)
  @Max(24 * 60)
  target_minutes: number;

  @ValidateIf(live)
  @IsInt()
  @Min(0)
  position: number;
}

export class PlanBlockDoc extends DocBase {
  @IsString()
  @MaxLength(ID_MAX)
  id: string;

  @ValidateIf(live)
  @IsString()
  @MaxLength(ID_MAX)
  item_id: string;

  @ValidateIf(liveSet('title'))
  @IsString()
  @MaxLength(BLOCK_TITLE_MAX)
  title?: string | null;

  @ValidateIf(live)
  @IsInt()
  @Min(MS_MIN)
  @Max(MS_MAX)
  start_at: number;

  @ValidateIf(live)
  @IsInt()
  @Min(MS_MIN)
  @Max(MS_MAX)
  end_at: number;

  @ValidateIf(live)
  @IsString()
  @MaxLength(64)
  tz: string;

  @ValidateIf(live)
  @IsIn(BLOCK_STATES)
  state: string;

  @ValidateIf(liveSet('ended_how'))
  @IsIn(BLOCK_END_HOWS)
  ended_how?: string | null;
}

const isMs = (v: unknown): v is number =>
  Number.isInteger(v) && (v as number) >= MS_MIN && (v as number) <= MS_MAX;

const MAX_PAUSES = 500;

// 멈춤 목록과 뽀모도로 설정 모양(앱 schema.ts의 pause·pomodoro 표와 같은 범위).
export function entryShapeError(e: EntryDoc): string | null {
  if (e.deleted) return null;
  if (e.end_at !== null && e.end_at < e.start_at) {
    return 'end_at must not be before start_at';
  }
  const pauses = e.pauses ?? [];
  if (!Array.isArray(pauses) || pauses.length > MAX_PAUSES) {
    return 'pauses must be an array of at most 500';
  }
  for (const p of pauses) {
    if (
      typeof p !== 'object' ||
      p === null ||
      !isMs(p.start_at) ||
      !(p.end_at === null || isMs(p.end_at))
    ) {
      return 'pause needs start_at and end_at(ms or null)';
    }
  }
  const pomo = e.pomodoro ?? null;
  if (pomo !== null) {
    const ok =
      typeof pomo === 'object' &&
      Number.isInteger(pomo.focus_min) &&
      pomo.focus_min >= 5 &&
      pomo.focus_min <= 90 &&
      Number.isInteger(pomo.break_min) &&
      pomo.break_min >= 1 &&
      pomo.break_min <= 30 &&
      Number.isInteger(pomo.rounds) &&
      pomo.rounds >= 1;
    if (!ok) return 'pomodoro is out of range';
  }
  return null;
}

export function blockShapeError(b: PlanBlockDoc): string | null {
  if (b.deleted) return null;
  if (!(b.end_at > b.start_at)) return 'end_at must be after start_at';
  if (b.state === 'ended' && !b.ended_how) return 'ended block needs ended_how';
  return null;
}

export function goalDateError(g: GoalDoc): string | null {
  const d = new Date(`${g.local_date}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(g.local_date)
    ? null
    : 'local_date is not a valid date';
}
