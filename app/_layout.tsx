import { AuthProvider } from '@/src/context/AuthContext';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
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
  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
  }, []);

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
