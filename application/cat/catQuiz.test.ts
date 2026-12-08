import {
  CODE_ALPHABET,
  decodeResult,
  encodeResult,
  ORDER,
  randomAnswers,
  scoreQuiz,
  type Answer,
  type Audience,
  type TypeKey,
} from './catQuiz';

function answersOf(n: number): Answer[] {
  const a: Answer[] = [];
  for (let i = 0; i < 8; i++) {
    a.push((n % 3) as Answer);
    n = Math.floor(n / 3);
  }
  return a;
}

describe('scoreQuiz', () => {
  it('한 축만 고르면 그 축 한 가지 유형, 성격 값 0.95/0.15', () => {
    const r = scoreQuiz([0, 0, 0, 0, 0, 0, 0, 0]);
    expect(r.type).toBe('l');
    expect(r.score).toEqual({ l: 16, c: 0, a: 0 });
    expect(r.value.l).toBeCloseTo(0.95);
    expect(r.value.c).toBeCloseTo(0.15);
  });

  it('1등이 2등의 1.5배 미만이면 섞은 유형, 같은 점수는 l > c > a', () => {
    expect(scoreQuiz([0, 1, 0, 1, 0, 1, 0, 1]).type).toBe('cl');
    expect(scoreQuiz([2, 2, 2, 2, 0, 0, 0, 1]).type).toBe('al'); // a 8, l 6
    expect(scoreQuiz([0, 0, 0, 0, 0, 1, 1, 2]).type).toBe('l'); // l 10, c 4 → 2.5배
  });

  it('축 점수로 비교한다', () => {
    expect(scoreQuiz([1, 1, 1, 0, 0, 2, 2, 2]).score).toEqual({ l: 4, c: 6, a: 6 });
    expect(scoreQuiz([1, 1, 1, 0, 0, 2, 2, 2]).type).toBe('ac'); // c 6 = a 6 → 섞임
    expect(scoreQuiz([1, 1, 1, 0, 0, 2, 2, 1]).type).toBe('c'); // c 8, l 4, a 4 → 2배
    expect(scoreQuiz([1, 1, 1, 0, 0, 0, 2, 1]).type).toBe('cl'); // c 8, l 6 → 1.33배라 섞임
  });

  it('6,561가지 답에서 여섯 유형이 모두 나오고 비율이 고정이다', () => {
    const count: Record<string, number> = {};
    for (let n = 0; n < 3 ** 8; n++) {
      const t = scoreQuiz(answersOf(n)).type;
      count[t] = (count[t] ?? 0) + 1;
    }
    const keys: TypeKey[] = ['l', 'c', 'a', 'cl', 'al', 'ac'];
    for (const k of keys) expect(count[k]).toBeGreaterThan(0);
    expect(count.l).toBe(997);
    expect(count.cl).toBe(1190);
    expect(Object.values(count).reduce((s, x) => s + x, 0)).toBe(6561);
  });

  it('성격 값 합은 늘 1.25', () => {
    for (let n = 0; n < 3 ** 8; n += 97) {
      const v = scoreQuiz(answersOf(n)).value;
      expect(v.l + v.c + v.a).toBeCloseTo(1.25);
    }
  });
});

describe('결과 코드', () => {
  it('학생·직장인 × 6,561가지 모두 왕복', () => {
    for (const who of [0, 1] as Audience[]) {
      for (let n = 0; n < 3 ** 8; n++) {
        const a = answersOf(n);
        const code = encodeResult(a, who);
        expect(code).toMatch(/^CAT-[2-9A-HJ-NP-Z]{5}$/);
        const d = decodeResult(code);
        expect(d).toEqual({ ok: true, answers: a, who, set: 0 });
      }
    }
  });

  it('빈칸·소문자·CAT 없이 넣어도 풀린다', () => {
    const code = encodeResult([0, 1, 2, 0, 1, 2, 0, 1], 1);
    const raw = code.slice(4).toLowerCase();
    expect(decodeResult(' ' + raw.slice(0, 2) + ' ' + raw.slice(2)).ok).toBe(true);
  });

  it('한 글자 오타는 모두 잡힌다', () => {
    const code = encodeResult([2, 1, 0, 0, 1, 2, 2, 0], 0).slice(4);
    for (let i = 0; i < 5; i++) {
      for (const ch of CODE_ALPHABET) {
        if (ch === code[i]) continue;
        const bad = code.slice(0, i) + ch + code.slice(i + 1);
        expect(decodeResult(bad)).toEqual({ ok: false, reason: 'invalid' });
      }
    }
  });

  it('글자 수·목록 밖 글자는 invalid', () => {
    expect(decodeResult('CAT-7K2Q')).toEqual({ ok: false, reason: 'invalid' });
    expect(decodeResult('CAT-0K2QX')).toEqual({ ok: false, reason: 'invalid' });
    expect(decodeResult('')).toEqual({ ok: false, reason: 'invalid' });
  });

  it('앱이 모르는 새 문항판 코드는 newer(CT9)', () => {
    const v2 = encodeResult([0, 0, 0, 0, 0, 0, 0, 0], 0, 1);
    expect(decodeResult(v2)).toEqual({ ok: false, reason: 'newer' });
    expect(decodeResult(v2, 1).ok).toBe(true);
  });
});

describe('보조', () => {
  it('답 순서는 문항마다 0·1·2를 한 번씩', () => {
    expect(ORDER).toHaveLength(8);
    for (const o of ORDER) expect([...o].sort()).toEqual([0, 1, 2]);
  });

  it('무작위 답은 8개, 0~2', () => {
    let i = 0;
    const seq = [0, 0.5, 0.99, 0.34, 0.67, 0.1, 0.9, 0.999999];
    expect(randomAnswers(() => seq[i++])).toEqual([0, 1, 2, 1, 2, 0, 2, 2]);
  });
});
