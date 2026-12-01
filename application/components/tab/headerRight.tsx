
import Entypo from '@expo/vector-icons/build/Entypo';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '@/components/ui/Text';
import LogoutModal from '../user/logoutModal';
import { useRouter } from 'expo-router';
import { makeStyles, useTheme } from '@/theme/theme';

export default function TabHeaderRight() {
  const styles = useStyles();
  const t = useTheme();
  const [visible, setVisible] = useState(false);
  const [logoutModalVisible, setLogoutModalVisible] = useState(false);
  const router = useRouter();

  const menuItems = [
    {
      label: '계정 관리',
      onPress: async () => {
        // push: 뒤로 가기로 탭 화면에 돌아온다(replace면 앱이 닫혔다)
        router.push('/(user)');
      },
    },
    {
      label: '로그아웃',
      onPress: () => {
        setLogoutModalVisible(true);
      },
    },
  ];
  return (
    <>
      <TouchableOpacity
        onPress={() => setVisible(!visible)}
        style={{ marginRight: 10 }}
        accessibilityRole='button'
        accessibilityLabel='메뉴'
      >
        {/* 아이콘은 폰 글자 크기를 따르지 않는다(1.3배에서 칸보다 커져 안 보였다, 2026-12-01) */}
        <Entypo name='dots-three-vertical' size={20} color={t.text} allowFontScaling={false} />
      </TouchableOpacity>
      <Modal
        visible={visible}
        transparent
        animationType='fade'
        onRequestClose={() => setVisible(false)}
      >
        <Pressable style={styles.overlay} onPress={() => setVisible(false)}>
          <View style={styles.menu}>
            {menuItems.map((item, idx) => (
              <TouchableOpacity
                key={item.label}
                onPress={() => {
                  // 고르면 메뉴를 닫는다(계정 관리에서 돌아왔을 때 메뉴가 열린 채 남지 않게)
                  setVisible(false);
                  item.onPress();
                }}
              >
                <Text style={styles.menuItem}>{item.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </Pressable>
      </Modal>
      {logoutModalVisible ? (
        <LogoutModal setLogoutModalVisible={setLogoutModalVisible} />
      ) : null}
    </>
  );
}
const useStyles = makeStyles((t) => StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    backgroundColor: t.overlay,
  },
  menu: {
    marginTop: 50, // 헤더 높이에 맞게 조정
    marginRight: 10,
    backgroundColor: t.sheet,
    borderRadius: 2,
    padding: 8,
    minWidth: 120,
    elevation: 5,
  },
  menuItem: {
    paddingVertical: 8,
    paddingHorizontal: 8,
    color: t.text,
  },
}));
