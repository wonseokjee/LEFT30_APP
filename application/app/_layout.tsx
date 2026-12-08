import { router, Stack } from 'expo-router';
import { AppState, StatusBar } from 'react-native'; //추가
import React, { useEffect, useState } from 'react';
import { initializeKakaoSDK } from '@react-native-kakao/core';
import * as Notifications from 'expo-notifications';
import { handleNotification } from '@/components/pushNotification/pushNotificationHandler';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import TabHeaderTitle from '@/components/tab/headerTitle';
import TabHeaderRight from '@/components/tab/headerRight';
import LoginExpiredAlertModal from '@/components/user/loginExpiredModal';
import * as SecureStore from 'expo-secure-store';
import { afterLogin } from '@/components/login/afterLogin';
import RecordSheet from '@/components/record/RecordSheet';
import RecordToast from '@/components/record/RecordToast';
import RestoreLine from '@/components/app/RestoreLine';
import BootError from '@/components/app/BootError';
import { bootRuntime, getRuntime, onForeground, settleBlocksNow } from '@/runtime/appRuntime';
import { logPingDisplayed } from '@/scheduler/pingEvents';
import { useAppStore } from '@/store/appStore';
import { useFonts } from 'expo-font';
import Entypo from '@expo/vector-icons/build/Entypo';
import * as SplashScreen from 'expo-splash-screen';
import { setFontReady } from '@/components/ui/Text';
import { THEME_KEY, useTheme, useThemeMode, type ThemeMode } from '@/theme/theme';
import { getSetting } from '@/db/records';

// 주아를 불러올 때까지 스플래시를 유지한다(visual 6.1 G8). 실패하면 시스템 글꼴로 진행.
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

const kakaoNativeAppKey = process.env.EXPO_PUBLIC_KAKAO_APP_KEY || '';

Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    return handleNotification(notification);
  },
});

type BootState = 'loading' | 'ready' | 'failed';

export default function RootLayout() {
  const t = useTheme();
  const [boot, setBoot] = useState<BootState>('loading');
  const lastResponse = Notifications.useLastNotificationResponse();
  // 위 막대 아이콘(Entypo) 글꼴도 먼저 불러온다. 늦게 오면 네이티브 헤더 오른쪽 ⋮가 빈 채로 남았다(2026-12-01 실기기).
  const [fontLoaded, fontError] = useFonts({ Jua: require('@/assets/fonts/Jua-Regular.ttf'), ...Entypo.font });
  const fontDone = fontLoaded || !!fontError;
  if (fontDone) setFontReady(fontLoaded);
  useEffect(() => {
    if (fontError) console.warn('font load failed', fontError);
    if (fontDone && boot !== 'loading') void SplashScreen.hideAsync().catch(() => undefined);
  }, [fontDone, fontError, boot]);

  // 1. 로컬 DB를 먼저 연다(R1). 실패하면 데이터를 지우지 않고 오류 화면만 보여준다.
  useEffect(() => {
    bootRuntime()
      .then(async (result) => {
        // 앱 안 화면 선택(D15)을 첫 화면 전에 읽는다.
        if (result.ok) {
          const mode = await getSetting<ThemeMode>(getRuntime().db, THEME_KEY).catch(() => null);
          if (mode) useThemeMode.getState().setMode(mode);
        }
        setBoot(result.ok ? 'ready' : 'failed');
      })
      .catch((e) => {
        console.warn('boot failed', e);
        setBoot('failed');
      });
  }, []);

  // 2. DB가 준비되면 로그인 확인. 서버 없이도 기록·알림은 동작한다.
  useEffect(() => {
    if (boot !== 'ready') return;
    //카카오 로그인 SDK 초기화
    initializeKakaoSDK(kakaoNativeAppKey);

    // 저장된 세션이 있으면 서버를 거치지 않고 들어간다(오프라인에서도 기록 가능).
    // 토큰이 만료됐으면 동기화가 needs_login을 알리고, 큐는 다시 로그인할 때까지 보존된다.
    const checkIsLoggedIn = async () => {
      const refreshToken = await SecureStore.getItemAsync('refreshToken');
      if (refreshToken) {
        await afterLogin(router);
      } else {
        router.replace('/(login)');
      }
    };
    checkIsLoggedIn();

    // 포그라운드로 올 때마다 시간대 확인 → 알림 예약 연장 → 동기화
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void onForeground();
    });
    return () => subscription.remove();
  }, [boot]);

  // 3. 30분 알림을 탭하면(앱이 꺼져 있었어도) 그 칸의 기록 시트를 연다.
  useEffect(() => {
    if (boot !== 'ready' || !lastResponse) return;
    const data = lastResponse.notification.request.content.data;
    if (data?.kind === 'ping' && typeof data.slotStart === 'string') {
      const seen = new Date(lastResponse.notification.date || Date.now());
      logPingDisplayed(getRuntime().db, data.slotStart, seen).catch((e) => console.warn('ping displayed failed', e));
      useAppStore.getState().openSheet(data.slotStart);
    }
    if (data?.kind === 'block_end' && typeof data.blockId === 'string') {
      const blockId = data.blockId;
      void settleBlocksNow().then(() => useAppStore.getState().openBlockSheet(blockId));
    }
    void Notifications.clearLastNotificationResponseAsync();
  }, [boot, lastResponse]);

  if (boot === 'loading' || !fontDone) return null;
  if (boot === 'failed') return <BootError />;

  return (
    <>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Stack
          initialRouteName='(login)/index' // Set the login page as the initial screen
          screenOptions={{
            headerStyle: { backgroundColor: t.wall },
            headerTintColor: t.text,
            headerTitle: () => <TabHeaderTitle />,
            headerRight: () => <TabHeaderRight />,
          }}
        >
          <Stack.Screen
            name='(login)/index' // Set the login page as the initial screen
            options={{
              headerShown: false,
            }}
          />
          <Stack.Screen
            name='(onboarding)/index'
            options={{
              headerShown: false,
            }}
          />
          <Stack.Screen
            name='(tabs)'
            options={{
              headerShown: true,
              contentStyle: { backgroundColor: t.wall },
            }}
          />
          <Stack.Screen
            name='(user)/index'
            options={{
              headerShown: true,
            }}
          />
          {/* 지난 기록·그날 자세히: 자기 '‹ 지난 기록' 줄을 쓰므로 공용 머리줄을 끈다(visual 4.3g K5, eng 7) */}
          <Stack.Screen name='day' options={{ headerShown: false, contentStyle: { backgroundColor: t.wall } }} />
          {/* 공부 고양이 테스트 시험판: 개발용 도구에서만 들어온다(left30-cat-test.md) */}
          <Stack.Screen name='cat-test' options={{ headerShown: false, contentStyle: { backgroundColor: t.wall } }} />
        </Stack>
        <RecordSheet />
        <RecordToast />
        <RestoreLine />
        <LoginExpiredAlertModal />
        <StatusBar
          // react-native의 StatusBar
          backgroundColor={t.wall}
          barStyle={t.dark ? 'light-content' : 'dark-content'}
          translucent={false} // StatusBar 아래로 내용이 내려오지 않게
        />
      </GestureHandlerRootView>
    </>
  );
}
