import * as SecureStore from 'expo-secure-store';
import { logout } from '@react-native-kakao/user';
import { useRouter } from 'expo-router';
import BasicModal from '../asset/basicModal';
import { pauseSync } from '@/runtime/appRuntime';

type SetLogoutModalVisibleProps = {
  setLogoutModalVisible: (visible: boolean) => void;
};

const LogoutModal: React.FC<SetLogoutModalVisibleProps> = ({
  setLogoutModalVisible,
}) => {
  const router = useRouter();
  //확인
  const handleConfirm = async () => {
    // 계정이 바뀌는 사이 남은 큐가 다음 사람 토큰으로 올라가지 않게 동기화를 멈춘다
    pauseSync();
    await SecureStore.deleteItemAsync('accessToken');
    await SecureStore.deleteItemAsync('refreshToken');
    await logout();
    router.replace('/(login)');
    setLogoutModalVisible(false);
  };
  const handleCancel = () => {
    setLogoutModalVisible(false);
  };

  return (
    <>
      <BasicModal
        setBasicModalVisible={setLogoutModalVisible}
        title='로그아웃 하시겠습니까?'
        handleConfirm={handleConfirm}
        handleCancel={handleCancel}
      />
    </>
  );
};

export default LogoutModal;
