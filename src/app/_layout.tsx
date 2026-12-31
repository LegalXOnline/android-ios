/**
 * Root layout — Expo Router entry point.
 *
 * Rules:
 * - ONE theme only. No DarkTheme / DefaultTheme / color-scheme detection.
 * - Wraps the app in all shared providers.
 * - Manages splash screen lifecycle.
 */
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';

import { AuthGate } from '@providers/AuthGate';
import { Providers } from '@providers/index';
import { UpdateGate } from '@providers/UpdateGate';
import { LX } from '@theme';

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  // AuthGate hides the splash — it knows when the stored session has been read.
  return (
    <Providers>
      {/* Dark icons: the bar is transparent under edge-to-edge, so what shows
          behind it is the screen's own warm background. */}
      <StatusBar style="dark" />
      <UpdateGate>
      <AuthGate>
      <Stack
        screenOptions={{
          headerShown: false,
          // Without this the navigator's own background shows through during a
          // push, which is a white flash on every transition.
          contentStyle: { backgroundColor: LX.bg },
          // Driven by react-native-screens, so the transition runs in the
          // platform's own animator rather than over the bridge — nothing the
          // JS thread is doing can stutter it.
          animation: 'slide_from_right',
          animationDuration: 280,
          // Android's predictive back is off in app.json, so the gesture is
          // what lets a pushed screen still be swiped away.
          gestureEnabled: true,
        }}
      >
        {/* Authenticated tab navigator */}
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        {/* Auth / onboarding flow */}
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        {/* Profile stack — pushed from Home avatar, not a tab */}
        <Stack.Screen name="profile" options={{ headerShown: false }} />
        {/* Knowledge Centre detail stacks */}
        <Stack.Screen name="knowledge" options={{ headerShown: false }} />
        <Stack.Screen name="updates" options={{ headerShown: false }} />
        {/* A live consultation — chat, voice or video */}
        <Stack.Screen name="consultation" options={{ headerShown: false }} />
        <Stack.Screen name="lawyer" options={{ headerShown: false }} />
        <Stack.Screen name="documents" options={{ headerShown: false }} />
        <Stack.Screen name="orders" options={{ headerShown: false }} />
        <Stack.Screen name="billing" options={{ headerShown: false }} />
        {/* 404 fallback */}
        <Stack.Screen name="+not-found" />
      </Stack>
      </AuthGate>
      </UpdateGate>
    </Providers>
  );
}
