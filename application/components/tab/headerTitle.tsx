import Entypo from '@expo/vector-icons/build/Entypo';
import { TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '@/theme/theme';

export default function TabHeaderTitle() {
  const t = useTheme();
  const router = useRouter();
  return (
    <TouchableOpacity
      onPress={() => {
        router.replace('/(tabs)');
      }}
    >
      <Entypo name='home' size={24} color={t.text} allowFontScaling={false} />
    </TouchableOpacity>
  );
}

