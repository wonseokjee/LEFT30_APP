import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { Notifier } from './scheduler';
import { CONTINUE_ACTION, CONTINUE_CATEGORY } from './plan';

export const PING_CHANNEL = 'ping';

// Android 알림 채널. 앱 시작 시 한 번 만든다(이미 있으면 갱신).
export async function ensurePingChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(PING_CHANNEL, {
    name: '30분 알림',
    importance: Notifications.AndroidImportance.HIGH,
  });
  // 버튼 묶음은 예약할 때 그 항목 이름으로 등록한다(R19, setContinueButton). 옛 continue_<카테고리> 묶음은
  // 업데이트 전에 예약된 알림이 쓰므로 지우지 않는다(누르면 continueTask가 F2로 받음).
}

export const expoNotifier: Notifier = {
  async hasPermission() {
    return (await Notifications.getPermissionsAsync()).granted;
  },
  async schedule(id, fireAt, content) {
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content,
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: fireAt,
        channelId: PING_CHANNEL,
      },
    });
  },
  async cancel(id) {
    await Notifications.cancelScheduledNotificationAsync(id);
  },
  // 앱을 열지 않고 백그라운드 작업(notifications/continueTask.ts)이 저장한다.
  async setContinueButton(title) {
    await Notifications.setNotificationCategoryAsync(CONTINUE_CATEGORY, [
      { identifier: CONTINUE_ACTION, buttonTitle: title, options: { opensAppToForeground: false } },
    ]);
  },
};
