import api from '@/api/api';
import { login } from '@react-native-kakao/user';
import * as SecureStore from 'expo-secure-store';
import { pauseSync } from '@/runtime/appRuntime';

export const handleLogin = async (): Promise<boolean> => {
  // 새 토큰을 저장하기 전에 멈춘다. afterLogin이 계정 정리를 마친 뒤 다시 켠다(resumeSync).
  pauseSync();
  try {
    const RefreshToken = await SecureStore.getItemAsync('refreshToken');
    let resKakao;
    if (RefreshToken) {
      resKakao = await login();
    } else {
      resKakao = await login({ useKakaoAccountLogin: true });
    }
    // console.log('Waiting for Kakao login response');

    // API 요청 처리
    const res = await api.get('/auth/kakaoLogin', {
      headers: {
        Authorization: `Bearer ${resKakao.accessToken}`,
      },
    });

    // 응답에서 토큰 및 사용자 ID 추출
    const accessToken = res.headers['authorization']?.replace('Bearer ', '');
    const refreshToken = res.headers['x-refresh-token'];
    const user_id = res.data.user_id;
    // 카카오 회원 번호(같은 사람인지 볼 때 씀). 예전 서버는 주지 않아 없을 수 있다.
    const kakao_id: unknown = res.data.kakao_id;

    if (!accessToken || !refreshToken || !user_id) {
      console.error('로그인 정보가 올바르지 않습니다.');
      return false;
    }

    // console.log('로그인 성공');
    // 토큰 및 사용자 ID를 SecureStore에 저장
    try {
      await SecureStore.setItemAsync('accessToken', accessToken);
    } catch (err) {
      console.error('Failed to store accessToken:', err);
      return false;
    }
    try {
      await SecureStore.setItemAsync('refreshToken', refreshToken);
    } catch (err) {
      console.error('Failed to store refreshToken:', err);
      return false;
    }
    try {
      if (typeof kakao_id === 'string' && kakao_id.length > 0) await SecureStore.setItemAsync('kakao_id', kakao_id);
      else await SecureStore.deleteItemAsync('kakao_id');
    } catch (err) {
      console.error('Failed to store kakao_id:', err);
      return false;
    }
    try {
      await SecureStore.setItemAsync('user_id', user_id);
    } catch (err) {
      console.error('Failed to store user_id:', err);
      return false;
    }

    return true;
  } catch (error) {
    console.error('Error during login:', error instanceof Error ? error.message : String(error));
    return false;
  }
};
