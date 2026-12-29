import { useAuth } from '@/src/context/AuthContext';
import { useRouter } from 'expo-router';
import { Alert } from 'react-native';

/**
 * Returns a guard function that checks if the user is authenticated.
 * If not, prompts the user to log in and navigates to `/auth/Login`.
 */
export function useRequireAuth() {
  const { isAuthenticated } = useAuth();
  const router = useRouter();

  const requireAuth = (actionName?: string): boolean => {
    if (isAuthenticated) return true;

    Alert.alert(
      'Login Required',
      actionName ? `Please login to ${actionName}.` : 'Please login to continue.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Login',
          onPress: () => router.push('/auth/Login'),
        },
      ]
    );
    return false;
  };

  return { isAuthenticated, requireAuth };
}
