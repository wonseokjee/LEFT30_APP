import { requireOptionalNativeModule } from 'expo-modules-core';
import type { Ongoing } from '@/record/ongoing';

// 안드로이드 진행 중 고정 알림(T8). 네이티브 모듈이 없는 빌드(옛 개발 빌드, iOS, 테스트)에서는 아무것도 하지 않는다.
type Native = { show(c: Ongoing): void; hide(): void };
const native = requireOptionalNativeModule<Native>('OngoingTimer');

export const ONGOING_TASK = 'Left30OngoingAction';

// 지금 내용과 앞으로 올 단계 전환(steps). 전환은 네이티브가 시스템 알람으로 앱 없이 그린다.
export function showOngoing(c: Ongoing): void {
  native?.show(c);
}

export function hideOngoing(): void {
  native?.hide();
}
