import { Alert, Platform, ToastAndroid } from 'react-native';

/**
 * Cross-platform user feedback helpers.
 */
export class FeedbackUtils {
  static showToast(message: string, title: string = 'Success'): void {
    if (Platform.OS === 'android') {
      ToastAndroid.show(message, ToastAndroid.SHORT);
    } else {
      Alert.alert(title, message);
    }
  }
}
