import { CAT_PATHS, catSpots, roomLayout } from './roomLayout';

// 홈 영역 = 화면 − 201(상태줄·위 막대·탭·내비 막대).
const home = (w: number, screenH: number) => roomLayout(w, screenH - 201);

describe('벽 발판(4.1, 2026-12-01 고정 간격)', () => {
  test('기준 폰 S23·픽셀과 아이폰 15는 발판 두 개(책상 v8)', () => {
    for (const [w, h] of [[360, 780], [412, 915], [393, 852], [384, 832]]) expect(home(w, h).steps).toHaveLength(2);
  });

  test('낮은 발판 = 책상 윗면 위 120k, 높은 발판 = 그 위 50k', () => {
    const L = home(412, 915);
    expect(L.steps).toHaveLength(2);
    expect(L.surfaceY - L.steps[0].spot.y + 2 * L.k).toBeCloseTo(120 * L.k);
    expect(L.steps[0].spot.y - L.steps[1].spot.y).toBeCloseTo(50 * L.k);
  });

  test('높은 발판이 날짜 줄 하한(44 + 64k)을 못 넘으면 낮은 발판만', () => {
    expect(home(375, 667).steps).toHaveLength(1);
    expect(home(360, 740).steps).toHaveLength(1);
    expect(home(360, 640).steps).toHaveLength(1);
  });
});

describe('고양이 자리와 점프 길', () => {
  test('책상 자리 = 첫 콜론 가운데(타이머 시:분)', () => {
    const L = home(393, 852);
    const s = catSpots(L, '00:42:10');
    const box = L.numRight - 0.63 * L.num * 6 - 0.3 * L.num * 2;
    expect(s.desk!.x).toBeCloseTo(box + 0.63 * L.num * 2 + 0.15 * L.num);
    expect(s.desk!.y).toBeCloseTo(L.surfaceY + 4 * L.k);
  });

  test('라벨 자리 = 라벨 오른쪽 끝 − 34k, 글자 길이와 무관', () => {
    const L = home(393, 852);
    expect(catSpots(L, '00:42:10').label).toEqual(catSpots(L, '19:06').label);
    expect(catSpots(L, '19:06').label!.x).toBeCloseTo(L.numRight - 4.1 - 34);
  });

  test('점프 길 모양(폭 비율로 나눈 값)이 폰마다 같다', () => {
    const shape = (w: number, h: number) => {
      const L = home(w, h);
      const s = catSpots(L, '00:42:10');
      return CAT_PATHS.filter(([a, b]) => s[a] && s[b]).map(([a, b]) => [
        (s[b]!.x - s[a]!.x) / L.k,
        (s[a]!.y - s[b]!.y) / L.k,
      ]);
    };
    const big = shape(412, 915);
    const wide = shape(360, 780);
    expect(big).toHaveLength(5);
    big.forEach(([dx, dy], i) => {
      expect(Math.abs(dx - wide[i][0])).toBeLessThan(4);
      expect(Math.abs(dy - wide[i][1])).toBeLessThan(4);
    });
  });

  test('높은 발판이 빠지면 높은 발판 길도 없다', () => {
    const s = catSpots(home(375, 667), '00:42:10');
    expect(s.high).toBeUndefined();
    expect(CAT_PATHS.filter(([a, b]) => s[a] && s[b])).toHaveLength(3);
  });
});
