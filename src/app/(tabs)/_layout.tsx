import { Tabs } from 'expo-router';

import { NavBar } from '@shared/components/navigation/NavBar';

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <NavBar {...props} />}>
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
