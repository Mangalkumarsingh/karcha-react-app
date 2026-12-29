import { AuthProvider } from '@/src/context/AuthContext';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';

// QueryClient singleton optimized for speed and resilience
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 0, // Never block UI with endless retries
      staleTime: 1000 * 60 * 3, // 3 minutes cache for fast screen transitions
      gcTime: 1000 * 60 * 15,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    },
  },
});

export default function RootLayout() {
  const router = useRouter();

  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
  }, []);

  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const groupId = response.notification.request.content.data?.groupId;
      if (groupId) {
        router.push({
          pathname: '/GroupDetail',
          params: { groupId: String(groupId) },
        });
      }
    });

    return () => subscription.remove();
  }, [router]);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            animation: 'slide_from_right',
          }}
        >
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="auth/Login" options={{ headerShown: false }} />
          <Stack.Screen name="auth/otp" options={{ headerShown: false }} />
          <Stack.Screen name="GroupDetail" options={{ headerShown: false }} />
          <Stack.Screen name="AddGroupMembers" options={{ headerShown: false }} />
          <Stack.Screen name="GroupBalancesScreen" options={{ headerShown: false }} />
          <Stack.Screen name="AddExpense" options={{ headerShown: false }} />
          <Stack.Screen name="ExpenseDetail" options={{ headerShown: false }} />
          <Stack.Screen name="SettleUp" options={{ headerShown: false, presentation: 'modal' }} />
        </Stack>
      </AuthProvider>
    </QueryClientProvider>
  );
}
