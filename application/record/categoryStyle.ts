import { GRAY_0, GRAY_9 } from '@/assets/palette';

// 카테고리 색은 쓰지 않는다(P3, 이름으로 구분). 남은 것은 배경 위 글자색 계산뿐.

// 배경색 위 글자색. 밝은 배경이면 어두운 글자.
export function textOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? GRAY_9 : GRAY_0;
}
