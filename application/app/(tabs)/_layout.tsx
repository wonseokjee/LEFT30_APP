import React from 'react';
import { View } from 'react-native';
import Entypo from '@expo/vector-icons/Entypo';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FONT } from '@/components/ui/Text';
import { TAB, useTheme } from '@/theme/theme';

/*
 * 하단 탭(2026-11-22 사용자, 시안 home-jua-20261118/tabs-old-style.html A): 이전 디자인 모양에 지금 색.
 * 위 모서리 15 둥글게, 위·양옆 1 테두리, 아이콘 28(Entypo check · home · pie-chart) + 글자 12, 높이 64.
 * 색은 테마와 상관없이 TAB 고정. 둥근 모서리 바깥 틈은 그 화면 바탕색(홈 바닥색, 나머지 벽색)으로 채운다.
 * 아래 안전 영역(아이폰 막대 등)이 있으면 탭 색을 그 아래까지 늘린다.
 */
const TAB_H = 64;
type IconName = React.ComponentProps<typeof Entypo>['name'];

export default function TabLayout() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const background = (under: string) =>
    function TabBackground() {
      return (
        <View style={{ flex: 1, backgroundColor: under }}>
          <View
            style={{
              flex: 1,
              backgroundColor: TAB.bg,
              borderColor: TAB.line,
              borderWidth: 1,
              borderBottomWidth: 0,
              borderTopLeftRadius: 15,
              borderTopRightRadius: 15,
            }}
          />
        </View>
      );
    };
  const icon = (name: IconName) =>
    function TabIcon({ color }: { color: string }) {
      return <Entypo name={name} size={28} color={color} />;
    };
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: TAB.on,
        tabBarInactiveTintColor: TAB.off,
        tabBarLabelStyle: { fontFamily: FONT, fontSize: 12, lineHeight: 16 },
        tabBarStyle: {
          height: TAB_H + insets.bottom,
          paddingBottom: insets.bottom,
          backgroundColor: 'transparent',
          borderTopWidth: 0,
          elevation: 0,
        },
        tabBarBackground: background(t.wall),
      }}
    >
      <Tabs.Screen name='todo' options={{ title: '할 일', tabBarIcon: icon('check') }} />
      <Tabs.Screen name='index' options={{ title: '홈', tabBarIcon: icon('home'), tabBarBackground: background(t.floor) }} />
      <Tabs.Screen name='plan' options={{ title: '시간표', tabBarIcon: icon('pie-chart') }} />
    </Tabs>
  );
}
