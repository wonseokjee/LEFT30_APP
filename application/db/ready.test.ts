// 앱 부팅과 알림 버튼 작업이 같은 순간 DB를 열어도 마이그레이션은 한 번만 돈다(2026-11-30 /review).
import { openNodeDb } from '@/test/nodeDb';

const mockOpen = jest.fn();
jest.mock('./expoDb', () => ({ openAppDb: () => mockOpen() }));

type ReadyModule = typeof import('./ready');

function freshReady(): ReadyModule {
  let mod!: ReadyModule;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = require('./ready');
  });
  return mod;
}

beforeEach(() => mockOpen.mockReset());

it('동시에 두 번 열어도 같은 DB 하나를 한 번만 마이그레이션한다', async () => {
  const db = openNodeDb();
  mockOpen.mockResolvedValue(db);
  const { openReadyDb } = freshReady();
  const [a, b] = await Promise.all([openReadyDb(), openReadyDb()]);
  expect(mockOpen).toHaveBeenCalledTimes(1);
  expect(a.db).toBe(b.db);
  expect(a.result.ok && b.result.ok).toBe(true);
  expect(a).toBe(b);
});

it('열기가 실패하면 약속을 버려 다음 호출이 다시 시도한다', async () => {
  const { openReadyDb } = freshReady();
  mockOpen.mockRejectedValueOnce(new Error('open failed'));
  await expect(openReadyDb()).rejects.toThrow('open failed');
  mockOpen.mockResolvedValue(openNodeDb());
  expect((await openReadyDb()).result.ok).toBe(true);
  expect(mockOpen).toHaveBeenCalledTimes(2);
});
