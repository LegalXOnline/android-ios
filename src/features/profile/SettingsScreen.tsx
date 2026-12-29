import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Icon, SafeScreenWrapper } from '@shared/components';
import { useGoBack } from '@shared/hooks/useGoBack';
import { LX, LXShape, LXType } from '@theme';

/** The website's own pages, so the app can never show an older policy than the one in force. */
const SITE = 'https://www.legalxonline.com';
const PAGES = [
  { title: 'Privacy Policy', path: '/privacy' },
  { title: 'Terms of Service', path: '/terms' },
  { title: 'Refund & Cancellation', path: '/refund-policy' },
  { title: 'Grievance Officer', path: '/grievance-officer' },
  { title: 'About LegalX', path: '/about' },
];

export function SettingsScreen() {
  const goBack = useGoBack('/profile');
  const [error, setError] = useState('');

  const run = (opening: Promise<unknown>) => {
    setError('');
    opening.catch(() => setError('Could not open that. Please try again.'));
  };

  return (
    <SafeScreenWrapper edges={['top', 'left', 'right']}>
      <AppHeader title="Settings" showBack onBackPress={goBack} showProfile={false} />
      <ScrollView contentContainerStyle={styles.content}>
        {error ? (
          <Text style={styles.error} accessibilityRole="alert">
            {error}
          </Text>
        ) : null}

        {Platform.OS !== 'web' ? (
          <>
            <Text style={styles.section}>Notifications</Text>
            <View style={styles.card}>
              <LinkRow title="Calls, messages and updates" onPress={() => run(Linking.openSettings())} />
            </View>
          </>
        ) : null}

        <Text style={styles.section}>Legal</Text>
        <View style={styles.card}>
          {PAGES.map((p) => (
            <LinkRow key={p.path} title={p.title} onPress={() => run(WebBrowser.openBrowserAsync(SITE + p.path))} />
          ))}
        </View>

        <Text style={styles.version}>LegalX {Constants.expoConfig?.version ?? ''}</Text>
      </ScrollView>
    </SafeScreenWrapper>
  );
}

function LinkRow({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Text style={styles.rowTitle}>{title}</Text>
      <Icon name="externalLink" size={18} color={LX.inkMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 12, paddingBottom: 40 },
  section: { ...LXType.sectionTitle, color: LX.ink, marginTop: 8 },
  card: { backgroundColor: LX.surface, borderRadius: LXShape.md, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 16 },
  pressed: { opacity: 0.7 },
  rowTitle: { ...LXType.bodyMedium, color: LX.ink, flex: 1 },
  version: { ...LXType.bodySmall, color: LX.inkMuted, textAlign: 'center', marginTop: 16 },
  error: { ...LXType.bodyMedium, color: LX.danger },
});
