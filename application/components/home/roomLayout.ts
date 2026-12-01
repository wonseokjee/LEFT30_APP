/*
 * 홈 고양이 방 배치(left30-visual.md 4.1·4.3c, 시안 design/cat-image room/home-desk.html).
 * 모든 값은 dp. 기준 폰 393dp 폭에서 시안과 같은 값이 나오고, 다른 폭은 폭에 비례한다(G7).
 *
 *   ┌──────────────────────┐  날짜(위 왼쪽)
 *   │ ▭ 낮은 발판   높은 발판 ▭│  벽 발판 2개(2026-11-30 D19, 4.1)
 *   │ 다음 30분 기록 알림까지│  라벨: 오른쪽 끝 = 숫자 고정선
 *   │ 12:41          🐈     │  숫자 칸 아래 끝 = 책상 윗면(G5), 고양이는 윗면 오른쪽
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

// 책상 v7(desk-light-front-v7, 원본 1774×968 기준 좌표, J12): 윗면 y181, 윗면 안쪽 y205, 뒷다리 끝 y762, 가로 166~1610(1444).
// 앱 파일은 같은 비율로 줄인 1365×745다(좌표는 원본 기준 그대로 씀).
const DESK_SRC_W = 1774;
const DESK_SRC_H = 968;
const DESK_TOP_Y = 181;
const DESK_SEAT_Y = 205;
const DESK_BACK_LEG_Y = 762;
const DESK_BODY_W = 1444;
const DESK_BOX_393 = 370;
const DESK_BODY_LEFT = 166; // 책상 그림에서 보이는 왼쪽 끝 x

// 벽 발판(wall-step-light.png = v8 SVG를 보이는 판만 잘라 PNG로, 735×119). 윗면 = 그림 y6. 보이는 길이 110 × k.
const STEP_SRC_W = 735;
const STEP_SRC_H = 119;
const STEP_TOP_Y = 6;
const STEP_LEN_393 = 110;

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
  // 책상 위 고양이 자리: 기준점(catPose.ts anchor)을 놓는 점. 책상 왼쪽 끝(숫자가 오른쪽에 붙어 빈 곳).
  catSpot: { x: number; y: number };
  // 벽 발판 두 개(4.1, 2026-11-30): 그림 상자와 고양이가 앉을 윗면 가운데.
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
  const numTop = surfaceY - 0.8 * num; // 숫자 칸 위 끝(주아 위 0.8em)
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
    // 고양이는 책상 왼쪽 끝(숫자가 오른쪽에 붙어 왼쪽이 빈다). 시 자리를 가려도 된다(G23).
    // x는 앉아 지켜봄 그림이 예전 자리(왼쪽 10)에 오게 기준점을 둔 값, y는 윗면 안쪽 + 4(시안 SURF + 4k).
    catSpot: { x: 63 * k, y: surfaceY + 4 * k },
    steps: [
      // 낮은 발판(왼쪽): 책상 왼쪽 끝 + 75, 숫자 칸 위 끝 − 85. 날짜와 라벨 사이 빈 벽.
      step(deskBodyLeft + 75 * k, numTop - 85 * k),
      // 높은 발판(오른쪽): 화면 폭 − 95, 숫자 칸 위 끝 − 175. 앉은 고양이 머리가 날짜 줄 아래에 머물게 44 + 64 이상.
      step(width - 95 * k, Math.max(44 + 64 * k, numTop - 175 * k)),
    ],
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
