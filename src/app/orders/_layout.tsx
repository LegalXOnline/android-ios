import { Stack } from 'expo-router';

// No initialRouteName: the first screen needs an order id, and every screen
// here falls back to My Orders when there is nothing behind it.
export default function OrdersLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* A stray edge swipe must not hang up a call. */}
      <Stack.Screen name="[id]/call" options={{ gestureEnabled: false }} />
    </Stack>
  );
}
