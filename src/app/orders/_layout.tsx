import { Stack } from 'expo-router';

export const unstable_settings = { initialRouteName: '[id]/index' };

export default function OrdersLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="[id]/index" />
      <Stack.Screen name="[id]/chat" />
      <Stack.Screen name="[id]/call" />
      <Stack.Screen name="[id]/addons" />
    </Stack>
  );
}
