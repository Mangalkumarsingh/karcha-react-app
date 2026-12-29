import { View, ActivityIndicator } from 'react-native';
import { Color } from '@/src/constants/color';

export default function OAuthRedirect() {
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Color.bg }}>
      <ActivityIndicator size="large" color={Color.primary} />
    </View>
  );
}
