import { Tabs } from 'expo-router';

import { NavBar } from '@shared/components/navigation/NavBar';
import { LX } from '@theme';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // Tabs cross-fade instead of cutting. Screens stay mounted either
        // way, so coming back to one shows the list it already had rather
        // than refetching into a skeleton.
        animation: 'fade',
        sceneStyle: { backgroundColor: LX.bg },
      }}
      tabBar={(props) => <NavBar {...props} />}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen
        name="documentation"
        options={{ title: 'Documents' }}
        listeners={({ navigation }) => ({
          tabPress: () => navigation.navigate('documentation', { screen: 'index' }),
        })}
      />
      <Tabs.Screen name="knowledge-centre" options={{ title: 'Knowledge' }} />
      <Tabs.Screen name="talk-to-lawyer" options={{ title: 'Lawyers' }} />
    </Tabs>
  );
}
