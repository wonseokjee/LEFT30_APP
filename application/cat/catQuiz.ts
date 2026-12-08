/*
 * 공부 고양이 테스트(docs/designs/left30-cat-test.md, CEO 리뷰 2026-12-07).
 * 문항판·점수·유형·결과 코드. 화면이 없는 순수 함수라 나중에 웹(left30.app/cat)도 같은 파일을 쓴다.
 * 지금은 개발용 도구에서만 열린다. 고양이 성격 저장은 고양이 감독·모션 뒤(CT1).
 */

export type Axis = 'l' | 'c' | 'a'; // l 느긋함, c 호기심, a 관심
export type Audience = 0 | 1; // 0 학생·수험생, 1 직장인·자격증
export type Answer = 0 | 1 | 2; // 표의 열 번호(보이는 순서가 아님)
export type TypeKey = 'l' | 'c' | 'a' | 'cl' | 'al' | 'ac';

export const AXES: readonly Axis[] = ['l', 'c', 'a'];
export const AXIS_NAME: Record<Axis, string> = { l: '느긋함', c: '호기심', a: '관심' };
export const QUESTION_SET = 0; // 문항판 v1
export const QUESTION_COUNT = 8;

type Question = { q: string; a: [string, string, string]; work?: { q?: string; a?: (string | null)[] } };

// 열 0 = l+2, 열 1 = c+2, 열 2 = a+2. 직장인판은 말투만 바꾼다(점수는 같다).
export const QUESTIONS: readonly Question[] = [
  { q: '공부를 시작할 때 나는', a: ['자리 정리하고 한 번에 쭉 앉는다', '오늘은 어디서 할지 장소부터 고른다', '스터디방에 "시작!" 하고 알린다'], work: { a: [null, null, '동료·스터디방에 "시작!" 하고 알린다'] } },
  { q: '집중이 깨지면', a: ['잠깐 눈 감았다가 같은 걸 이어서 한다', '다른 과목으로 갈아탄다', '친구에게 어디까지 했는지 물어본다'], work: { a: [null, '다른 일로 갈아탄다', '동료에게 어디까지 했는지 물어본다'] } },
  { q: '가장 잘 맞는 공부 시간은', a: ['3시간 한 번에 길게', '25분씩 짧게 여러 번', '같이 하는 사람과 시간을 맞춰서'] },
  { q: '공부 장소는', a: ['늘 앉는 내 자리', '카페·도서관·집을 돌아가며', '남들이 공부하는 게 보이는 곳'] },
  { q: '계획표는', a: ['큰 덩어리만 정하고 밀고 나간다', '새 플래너·새 앱을 자주 써 본다', '다 하면 인증샷을 올린다'] },
  { q: '시험 일주일 전', a: ['평소 하던 대로 간다', '요약법·문제집을 새로 찾아본다', '스터디로 모의고사를 같이 푼다'], work: { q: '시험·마감 일주일 전' } },
  { q: '쉬는 시간에는', a: ['눈 붙이고 쉰다', '궁금했던 영상·글을 찾아본다', '친구와 수다 떤다'], work: { a: [null, null, '동료와 수다 떤다'] } },
  { q: '듣고 싶은 칭찬은', a: ['"진짜 꾸준하다"', '"모르는 게 없네"', '"요즘 열심히 하더라"'] },
];

// 문항마다 보이는 답 순서(열 번호). 고정이라 앱·웹이 같다.
export const ORDER: readonly (readonly Answer[])[] = [
  [0, 1, 2], [2, 0, 1], [1, 2, 0], [0, 2, 1], [2, 1, 0], [1, 0, 2], [2, 0, 1], [0, 1, 2],
];

export function questionText(i: number, who: Audience): string {
  const q = QUESTIONS[i];
  return (who === 1 && q.work?.q) || q.q;
}

export function answerText(i: number, col: Answer, who: Audience): string {
  const q = QUESTIONS[i];
  return (who === 1 && q.work?.a?.[col]) || q.a[col];
}

export type CatType = { name: string; line: string; fav: string };
export const TYPES: Record<TypeKey, CatType> = {
  l: { name: '식빵 장인', line: '한 번 앉으면 끝장 보는 몰입형', fav: '책상 밑' },
  c: { name: '우다다 탐험가', line: '과목도 장소도 바꿔 가며 신나는 탐색형', fav: '라벨 위' },
  a: { name: '집사 바라기', line: '누가 볼 때 힘이 나는 함께형', fav: '콜론 앞' },
  cl: { name: '낮잠 탐험가', line: '오래 앉되 가끔 길을 바꾸는 타입', fav: '높은 발판' },
  al: { name: '무릎 고양이', line: '곁에 누가 있으면 오래 버티는 타입', fav: '콜론 앞' },
  ac: { name: '창가 수다쟁이', line: '새로운 걸 찾고 자랑하는 타입', fav: '라벨 위' },
};

export type QuizResult = {
  score: Record<Axis, number>; // 축 점수 0~16
  value: Record<Axis, number>; // 성격 값 0.15~0.95(9.3a)
  type: TypeKey;
};

export function scoreQuiz(answers: readonly Answer[]): QuizResult {
  if (answers.length !== QUESTION_COUNT) throw new Error('answers must have 8 items');
  const score: Record<Axis, number> = { l: 0, c: 0, a: 0 };
  for (const col of answers) score[AXES[col]] += 2;
  // 큰 순, 같으면 l > c > a
  const ranked = [...AXES].sort((p, q) => score[q] - score[p] || AXES.indexOf(p) - AXES.indexOf(q));
  const [first, second] = ranked;
  const type = (score[first] >= 1.5 * score[second] ? first : [first, second].sort().join('')) as TypeKey;
  const value = { l: 0, c: 0, a: 0 } as Record<Axis, number>;
  for (const k of AXES) value[k] = 0.15 + (0.8 * score[k]) / 16;
  return { score, value, type };
}

// 건너뛰기·legacy: 답을 무작위로 골라 같은 공식으로(값 범위·합이 테스트와 같다).
export function randomAnswers(rand: () => number = Math.random): Answer[] {
  return Array.from({ length: QUESTION_COUNT }, () => Math.min(2, Math.floor(rand() * 3)) as Answer);
}

// ---- 결과 코드: CAT- + 4글자(32진수, 큰 자리부터) + 확인 글자 ----
export const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const WEIGHTS = [1, 3, 5, 7];
const ANSWER_SPACE = 3 ** QUESTION_COUNT; // 6561

function checkChar(v: readonly number[]): number {
  return v.reduce((s, x, i) => s + x * WEIGHTS[i], 0) % 32;
}

export function encodeResult(answers: readonly Answer[], who: Audience, set: number = QUESTION_SET): string {
  if (answers.length !== QUESTION_COUNT) throw new Error('answers must have 8 items');
  let n = (set * 2 + who) * ANSWER_SPACE;
  answers.forEach((d, i) => (n += d * 3 ** i));
  const v: number[] = [];
  for (let k = 0; k < 4; k++) {
    v.unshift(n % 32);
    n = Math.floor(n / 32);
  }
  return 'CAT-' + v.map((i) => CODE_ALPHABET[i]).join('') + CODE_ALPHABET[checkChar(v)];
}

export type DecodeResult =
  | { ok: true; answers: Answer[]; who: Audience; set: number }
  | { ok: false; reason: 'invalid' | 'newer' };

export function decodeResult(input: string, knownSet: number = QUESTION_SET): DecodeResult {
  let t = input.toUpperCase().replace(/[\s-]/g, '');
  if (t.startsWith('CAT')) t = t.slice(3);
  if (t.length !== 5) return { ok: false, reason: 'invalid' };
  const v = [...t].map((ch) => CODE_ALPHABET.indexOf(ch));
  if (v.includes(-1)) return { ok: false, reason: 'invalid' };
  if (checkChar(v.slice(0, 4)) !== v[4]) return { ok: false, reason: 'invalid' };
  const n = ((v[0] * 32 + v[1]) * 32 + v[2]) * 32 + v[3];
  const hi = Math.floor(n / ANSWER_SPACE);
  const set = Math.floor(hi / 2);
  if (set >= 32) return { ok: false, reason: 'invalid' };
  if (set > knownSet) return { ok: false, reason: 'newer' };
  const answers: Answer[] = [];
  let r = n % ANSWER_SPACE;
  for (let i = 0; i < QUESTION_COUNT; i++) {
    answers.push((r % 3) as Answer);
    r = Math.floor(r / 3);
  }
  return { ok: true, answers, who: (hi % 2) as Audience, set };
}

export const DECODE_MESSAGE: Record<'invalid' | 'newer', string> = {
  invalid: '코드를 다시 확인해 주세요',
  newer: '새 문항으로 한 결과예요. 앱을 업데이트하면 받을 수 있어요',
};
