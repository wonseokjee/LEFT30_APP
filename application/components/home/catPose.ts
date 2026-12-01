/*
 * 삼색이 포즈별 크기·기준점(left30-visual.md 5.2, 2026-11-30 사용자 맞춤, 원본 scale-2026-11-30.json).
 * 기준 tail_up 원본 1130px = 70dp(393dp 화면). 표시 크기 = 캔버스 × (70 / 1130) × scale × k.
 * anchor(0~1)는 몸 아래 가운데(무게가 실린 곳). 이 점을 자리 좌표(책상 윗면, 발판 윗면 등)에 놓는다.
 * 좌우 반전한 자리는 anchor x를 1 − x로 뒤집는다.
 */
export type CatPose = 'tail_up' | 'sit_watch' | 'loaf' | 'sleep' | 'groom' | 'yawn';

type PoseSpec = { w: number; h: number; scale: number; ax: number; ay: number };

// 원본 캔버스(px), scale, anchor(원본 px). 표에 있지만 앱에 그림이 없는 포즈(knead·eat 등)는 그림을 넣을 때 더한다.
const POSES: Record<CatPose, PoseSpec> = {
  tail_up: { w: 1392, h: 1130, scale: 1, ax: 644, ay: 1097 },
  sit_watch: { w: 1392, h: 1130, scale: 1, ax: 853, ay: 1047 },
  loaf: { w: 1545, h: 1018, scale: 0.75, ax: 746, ay: 945 },
  sleep: { w: 1392, h: 1130, scale: 0.82, ax: 729, ay: 852 },
  groom: { w: 1392, h: 1130, scale: 0.98, ax: 694, ay: 1015 },
  yawn: { w: 1392, h: 1130, scale: 1, ax: 731, ay: 1081 },
};

const BASE = 70 / 1130;

export type CatBox = { left: number; top: number; width: number; height: number; flip: boolean };

// 자리 (x, y)에 anchor를 맞춘 그림 상자(dp).
export function catBox(pose: CatPose, x: number, y: number, k: number, flip = false): CatBox {
  const p = POSES[pose];
  const f = BASE * p.scale * k;
  const ax = flip ? p.w - p.ax : p.ax;
  return { left: x - ax * f, top: y - p.ay * f, width: p.w * f, height: p.h * f, flip };
}
