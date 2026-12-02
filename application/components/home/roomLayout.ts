/*
 * 홈 고양이 방 배치(left30-visual.md 4.1·4.3c, 시안 design/cat-image room/home-desk.html).
 * 모든 값은 dp. 기준 폰 393dp 폭에서 시안과 같은 값이 나오고, 다른 폭은 폭에 비례한다(G7).
 *
 *   ┌──────────────────────┐  날짜(위 왼쪽)
 *   │ ▭ 낮은 발판   높은 발판 ▭│  벽 발판 2개(D19). 책상 윗면 기준 고정 간격 120·50(2026-12-01, 4.1)
 *   │ 다음 30분 기록 알림까지│  라벨: 오른쪽 끝 = 숫자 고정선
 *   │ 12🐈41                │  숫자 칸 아래 끝 = 책상 윗면(G5), 책상 위 고양이는 첫 콜론을 가림
 *   │ ▔▔▔▔▔ 책상 ▔▔▔▔▔▔▔   │  뒷다리 끝 = 바닥선 바로 아래
 *   ├─────── 바닥선(63%) ──┤
 *   │      (가구 자리)       │
 *   │   오늘 지금까지 2줄    │  줄 묶음(바닥 줄·정지 줄·막대) 아래 끝 = 버튼 위 16
 *   │ [  시작  ][ 정지  ]   │  네모 두 버튼, 아래 끝 = 탭 위 12(디자인 리뷰 5 J13)
 *   └──────────────────────┘
 */

// 방 그림 1024×1536, 벽·바닥 경계는 높이의 63%.
export const ROOM_W = 1024;
export const ROOM_H = 1536;
export const FLOOR_RATIO = 0.63;

// 책상 v8(desk-light-front-v8, 원본 1774×826 기준 좌표): v7에서 y258 아래 다리만 세로 80%(2026-12-01, 4.1).
// 윗면 y181, 윗면 안쪽 y205, 뒷다리 끝 y661, 가로 166~1610(1444). 앱 파일은 같은 비율로 줄인 1365×636(좌표는 원본 기준).
const DESK_SRC_W = 1774;
const DESK_SRC_H = 826;
const DESK_TOP_Y = 181;
const DESK_SEAT_Y = 205;
const DESK_BACK_LEG_Y = 661;
const DESK_BODY_W = 1444;
const DESK_BOX_393 = 370;
const DESK_BODY_LEFT = 166; // 책상 그림에서 보이는 왼쪽 끝 x

// 벽 발판(wall-step-light.png = v8 SVG를 보이는 판만 잘라 PNG로, 735×119). 윗면 = 그림 y6. 보이는 길이 110 × k.
const STEP_SRC_W = 735;
const STEP_SRC_H = 119;
const STEP_TOP_Y = 6;
const STEP_LEN_393 = 110;
// 발판 높이(2026-12-01 사용자): 낮은 = 책상 윗면 위 120, 높은 = 그 위 50. 점프 모양이 폰마다 같게 책상 기준 고정 간격.
const STEP_LOW_393 = 120;
const STEP_HIGH_393 = 50;
// 높은 발판 윗면 하한: 앉은 고양이 머리가 날짜 줄 아래에 머문다. 못 넘으면 높은 발판을 뺀다(작은 화면, 4.1).
// 벽 숨숨집 그림이 오면 같은 자리(선반 가운데 x = 폭 − 100k)에 두고 하한은 14 + 78k(동굴 지붕)로 바꾼다(4.1a 2절, 2026-12-02).
const STEP_HIGH_MIN = 44;
const STEP_HIGH_MIN_393 = 64;
// 라벨 위 고양이: 라벨 오른쪽 끝 − 34(9.3a).
const LABEL_SPOT_393 = 34;

// 주아 숫자 글자 폭(1000 기준). 칸 폭은 가장 넓은 4(628)보다 조금 넓은 0.63em(G4).
export const JUA_ADV: Record<string, number> = { 0: 612, 1: 411, 2: 585, 3: 550, 4: 628, 5: 577, 6: 618, 7: 605, 8: 581, 9: 589 };
export const DIGIT_EM = 0.63;
export const COLON_EM = 0.3;

export const NUM_393 = 80;
export const NUM_MAX = 96;
export const SIDE = 26; // 숫자 왼쪽 여백
export const TAB_GAP = 12; // 버튼 아래 끝 ~ 탭 위(J13)
export const BUTTON_H = 52;
export const BUTTON_SIDE = 16; // 두 버튼 좌우 여백, 사이 10
export const LINES_GAP = 16; // 줄 묶음 아래 끝 ~ 버튼 위

export type RoomLayout = {
  k: number; // 393 대비 비율
  room: { left: number; top: number; width: number; height: number };
  floorY: number;
  desk: { left: number; top: number; width: number; height: number };
  surfaceY: number; // 숫자 칸 아래 끝·고양이 발
  num: number; // 큰 숫자 글자 크기
  numRight: number; // 큰 숫자 오른쪽 끝 고정선(초 자리가 늘 같은 곳, 2026-11-30)
  // 벽 발판(4.1): 그림 상자와 고양이가 앉을 윗면 가운데. [낮은, 높은], 작은 화면은 [낮은]만.
  steps: { left: number; top: number; width: number; height: number; spot: { x: number; y: number } }[];
  buttonTop: number;
  linesBottom: number; // 줄 묶음 아래 끝(위에서부터). 묶음은 이 선에서 위로 쌓인다
};

export function roomLayout(width: number, height: number): RoomLayout {
  const k = width / 393;
  // 방 그림은 cover로 깐다.
  const scale = Math.max(width / ROOM_W, height / ROOM_H);
  const rw = ROOM_W * scale;
  const rh = ROOM_H * scale;
  const room = { left: (width - rw) / 2, top: (height - rh) / 2, width: rw, height: rh };
  const floorY = room.top + rh * FLOOR_RATIO;

  const ds = (DESK_BOX_393 * k) / DESK_BODY_W;
  const deskTop = floorY + 4 * k - (DESK_BACK_LEG_Y - DESK_TOP_Y) * ds; // 뒷다리 끝이 바닥선 바로 아래
  const desk = {
    left: (width - DESK_SRC_W * ds) / 2,
    top: deskTop - DESK_TOP_Y * ds,
    width: DESK_SRC_W * ds,
    height: DESK_SRC_H * ds,
  };
  const surfaceY = Math.round(deskTop + (DESK_SEAT_Y - DESK_TOP_Y) * ds); // 윗면 안쪽

  const num = Math.min(NUM_MAX, Math.round(NUM_393 * k));
  const lowTop = surfaceY - STEP_LOW_393 * k;
  const highTop = lowTop - STEP_HIGH_393 * k;
  const deskBodyLeft = desk.left + DESK_BODY_LEFT * ds;
  const ss = (STEP_LEN_393 * k) / STEP_SRC_W;
  const step = (cx: number, top: number) => ({
    left: cx - (STEP_SRC_W * ss) / 2,
    top: top - STEP_TOP_Y * ss,
    width: STEP_SRC_W * ss,
    height: STEP_SRC_H * ss,
    spot: { x: cx, y: top + 2 * k },
  });
  const buttonTop = height - TAB_GAP - BUTTON_H;
  return {
    k,
    room,
    floorY,
    desk,
    surfaceY,
    num,
    // 오른쪽 끝 = 예전 왼쪽 맞춤 때 시:분:초 8칸이 끝나던 자리. 칸이 늘면 숫자는 왼쪽으로 자란다.
    numRight: SIDE * k - (num * (DIGIT_EM - 0.56)) / 2 + numWidth('00:00:00', num),
    // 낮은 발판(왼쪽): 책상 왼쪽 끝 + 75, 윗면 위 120. 높은 발판(오른쪽): 화면 폭 − 95, 그 위 50.
    steps: highTop >= STEP_HIGH_MIN + STEP_HIGH_MIN_393 * k
      ? [step(deskBodyLeft + 75 * k, lowTop), step(width - 95 * k, highTop)]
      : [step(deskBodyLeft + 75 * k, lowTop)],
    buttonTop,
    linesBottom: buttonTop - LINES_GAP,
  };
}

// 끝 숫자는 칸 가운데에서 오른쪽으로 (칸 폭 − 글자 폭) ÷ 4만큼만 옮긴다(2026-11-21 사용자 선택).
export function lastDigitShift(digit: string, num: number): number {
  const adv = JUA_ADV[digit];
  if (adv === undefined) return 0;
  return ((DIGIT_EM * 1000 - adv) / 1000) * num / 4;
}

// 숫자 칸들의 폭(숫자 0.63em, 콜론 0.3em).
export function numWidth(text: string, num: number): number {
  let w = 0;
  for (const ch of text) w += (ch === ':' ? COLON_EM : DIGIT_EM) * num;
  return w;
}

// 라벨 고정선(숫자 상자 왼쪽에서): 마지막 칸 오른쪽 끝 − 4.1(80 기준).
export function labelLine(text: string, num: number): number {
  return numWidth(text, num) - (4.1 * num) / 80;
}

/*
 * 고양이 자리(9.3a)와 점프 길(4.1, 2026-12-01). 자리는 모두 책상 윗면·숫자 고정선 기준이라
 * 폰 폭 비율로만 변하고, 점프 그림 하나를 모든 폰에서 쓴다.
 *
 *              높은 발판
 *   낮은 발판 ↗        ↘
 *      ↑  ↖        라벨 위(오른쪽 끝 − 34)
 *      │     ↖  ↙
 *   책상(첫 콜론)
 */
export type SpotName = 'desk' | 'label' | 'low' | 'high';
export type Spot = { x: number; y: number };

export function catSpots(L: RoomLayout, text: string): Partial<Record<SpotName, Spot>> {
  const box = L.numRight - numWidth(text, L.num);
  const colon = text.indexOf(':');
  // 책상: 고양이 가운데 = 첫 콜론(타이머 시:분, 알림까지는 그 숫자의 콜론) 가운데. 시간을 가린다(G23).
  const deskX = colon < 0 ? box + numWidth(text, L.num) / 2 : box + numWidth(text.slice(0, colon), L.num) + (COLON_EM * L.num) / 2;
  const spots: Partial<Record<SpotName, Spot>> = {
    desk: { x: deskX, y: L.surfaceY + 4 * L.k },
    label: { x: L.numRight - (4.1 * L.num) / 80 - LABEL_SPOT_393 * L.k, y: L.surfaceY - 0.8 * L.num - 26 },
    low: L.steps[0].spot,
  };
  if (L.steps[1]) spots.high = L.steps[1].spot;
  return spots;
}

// 점프 길(양방향). 책상 위에서 높은 발판으로 바로 뛰지 않는다(높이 차가 커서).
export const CAT_PATHS: [SpotName, SpotName][] = [
  ['desk', 'low'],
  ['label', 'low'],
  ['label', 'desk'],
  ['low', 'high'],
  ['high', 'label'],
];
