import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/Text';
import { useRouter } from 'expo-router';
import { unlink } from '@react-native-kakao/user';
import * as SecureStore from 'expo-secure-store';

import QuietTimeModal from '@/components/user/quietTimeModal';
import WithdrawalModal from '@/components/user/withdrawalModal';
import { readQuiet } from '@/scheduler/scheduler';
import type { Quiet } from '@/scheduler/plan';
import { getRuntime, pauseSync } from '@/runtime/appRuntime';
import DevTools from '@/components/dev/DevTools';
import PauseSwitch from '@/components/quiet/PauseSwitch';
import ThemePicker from '@/components/user/ThemePicker';
import HomeBarsSwitch from '@/components/user/HomeBarsSwitch';
import { makeStyles } from '@/theme/theme';

export default function UserPage() {
  const styles = useStyles();
  const router = useRouter();
  const [quietModalVisible, setQuietModalVisible] = useState(false);
  const [quiet, setQuiet] = useState<Quiet>([]);
  const [WithdrawalModalVisible, setWithdrawalModalVisible] = useState(false);

  const unLinkKakao = async () => {
    try {
      await unlink();
      // 로그아웃과 같이 두 토큰을 모두 지운다(남은 accessToken으로 동기화가 계속 나가지 않게)
      pauseSync();
      await SecureStore.deleteItemAsync('accessToken');
      await SecureStore.deleteItemAsync('refreshToken');
      router.replace('/(login)'); // 계정 연동 해제 성공 시 로그인 페이지로 이동
    } catch (error) {
      console.error('Unlink failed:', error);
    }
  };
  const quietTimeSetting = async () => {
    try {
      setQuiet(await readQuiet(getRuntime().db));
      setQuietModalVisible(true);
    } catch (error) {
      console.error('Load quiet time failed:', error);
    }
  };
  const handleWithdrawal = () => {
    setWithdrawalModalVisible(true);
  };

  return (
    <>
      <View style={styles.container}>
        <View style={styles.logoContainer}>
          <Text style={styles.title}>계정 관리</Text>
        </View>
        <View style={styles.contentContainer}>
          <Text style={styles.subtitle}>카카오 계정 연동 해제</Text>
          <View style={styles.buttonContainer}>
            <TouchableOpacity style={styles.unlinkButton} onPress={unLinkKakao}>
              <Text style={styles.kakaoText}>카카오 계정 해제하기</Text>
            </TouchableOpacity>
          </View>
        </View>
        <View style={styles.contentContainer}>
          <Text style={styles.subtitle}>방해금지 시간</Text>
          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={styles.quietTimeButton}
              onPress={quietTimeSetting}
            >
              <Text style={styles.buttonText}>방해금지 시간 설정</Text>
            </TouchableOpacity>
          </View>
          <PauseSwitch />
        </View>
        <View style={styles.contentContainer}>
          <Text style={styles.subtitle}>화면</Text>
          <ThemePicker />
          <HomeBarsSwitch />
        </View>
        <View style={styles.contentContainer}>
          <Text style={styles.subtitle}>회원 탈퇴</Text>
          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={styles.quietTimeButton}
              onPress={handleWithdrawal}
            >
              <Text style={styles.buttonText}>회원 탈퇴 하기</Text>
            </TouchableOpacity>
          </View>
        </View>
        {__DEV__ && <DevTools />}
      </View>
      {quietModalVisible ? (
        <QuietTimeModal initial={quiet} setModalVisible={setQuietModalVisible} />
      ) : null}
      {WithdrawalModalVisible ? (
        <WithdrawalModal
          setWithdrawalModalVisible={setWithdrawalModalVisible}
        />
      ) : null}
    </>
  );
}
//kakao_login_medium_narrow

const useStyles = makeStyles((t) => StyleSheet.create({
  container: {
    flex: 1,
    // justifyContent: 'center',
    // alignItems: 'center',
    backgroundColor: t.wall,
    padding: '2%',
  },
  logoContainer: {},
  title: {
    fontSize: 18,
    marginBottom: 20,
    color: t.text,
    // borderWidth: 1,
    // borderColor: t.text,
  },
  contentContainer: {
    // borderWidth: 1,
    // borderColor: t.text,
    marginBottom: 20,
  },
  subtitle: {
    fontSize: 16,
    color: t.text,
    marginBottom: 20,
  },
  buttonContainer: {
    alignItems: 'center',
  },
  unlinkButton: {
    // flex: 1,
    paddingVertical: 10,
    // marginHorizontal: 5,
    width: '50%',
    borderRadius: 5,
    alignItems: 'center',
    backgroundColor: '#FEE500',
  },
  quietTimeButton: {
    // flex: 1,
    paddingVertical: 10,
    width: '50%',
    borderRadius: 5,
    alignItems: 'center',
    backgroundColor: t.acc,
  },
  buttonText: {
    color: t.onAcc,
    fontSize: 16,
  },
  // 카카오 노란 바탕은 테마와 상관없이 같으니 글자도 늘 검정 85%(카카오 버튼 안내, 로그인 버튼과 같음)
  kakaoText: {
    color: 'rgba(0,0,0,0.85)',
    fontSize: 16,
  },
}));
