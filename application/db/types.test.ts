import { ANSWER_ITEMS, BUILTIN_ITEM_IDS, CATEGORIES, CATEGORY_ITEM, GOAL_ITEM, LEGACY_ITEM, STUDY_ITEM, SYSTEM_ITEMS } from './types';

// 답 목록 한 곳(T7'): 다른 표는 모두 이 7칸 안의 항목을 가리켜야 한다(손으로 맞춘 목록이 어긋나면 실패).
describe('기본 항목 목록(eng 5 확정 설계)', () => {
  it('알림 답 7칸은 일·공부·운동·식사·이동·쉼·기타 순이고 모두 보인다', () => {
    expect(SYSTEM_ITEMS.map((i) => i.name)).toEqual(['일', '공부', '운동', '식사', '이동', '쉼', '기타']);
    expect(ANSWER_ITEMS).toEqual(['work', 'focus', 'exercise', 'meal', 'move', 'rest', 'other']);
    expect(SYSTEM_ITEMS.every((i) => !i.hidden)).toBe(true);
    expect(STUDY_ITEM).toBe('focus');
  });

  it('옛 카테고리(F2)·옛 항목·목표 대응은 모두 7칸 안을 가리킨다', () => {
    for (const c of CATEGORIES) expect(ANSWER_ITEMS).toContain(CATEGORY_ITEM[c]);
    expect(CATEGORY_ITEM).toMatchObject({ work: 'work', self_dev: 'focus', sleep: 'rest', relationship: 'other' });
    for (const to of Object.values(LEGACY_ITEM)) expect(ANSWER_ITEMS).toContain(to);
    expect(GOAL_ITEM).toEqual({ work: 'focus', self_dev: 'focus' });
  });

  it('탈퇴 지우기가 남기는 id = 7칸 + 아직 안 지운 옛 항목', () => {
    expect([...BUILTIN_ITEM_IDS].sort()).toEqual([...ANSWER_ITEMS, 'relationship', 'sleep'].sort());
  });
});
