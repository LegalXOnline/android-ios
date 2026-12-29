import * as WebBrowser from 'expo-web-browser';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@shared/components';
import { LXShape } from '@theme';
import { Auth } from './tokens';

export function ErrorBanner({ message }: { message: string }) {
  return (
    <View style={styles.banner} accessibilityRole="alert">
      <Icon name="warning" size={17} color={Auth.danger} />
      <Text style={styles.bannerText}>{message}</Text>
    </View>
  );
}

export function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="link">
      <Text style={styles.link}>{label}</Text>
    </Pressable>
  );
}

/** Agreeing to something means being able to read it. */
export function LegalNote() {
  const open = (path: string) => void WebBrowser.openBrowserAsync(`https://www.legalxonline.com${path}`).catch(() => undefined);
  return (
    <Text style={styles.legal}>
      By continuing you agree to the{' '}
      <Text style={styles.legalLink} accessibilityRole="link" onPress={() => open('/terms')}>
        Terms of Service
      </Text>{' '}
      and{' '}
      <Text style={styles.legalLink} accessibilityRole="link" onPress={() => open('/privacy')}>
        Privacy Policy
      </Text>
      .
    </Text>
  );
}

export function AuthFooter({
  question,
  action,
  onPress,
}: {
  question: string;
  action: string;
  onPress: () => void;
}) {
  return (
    <View style={styles.footer}>
      <View style={styles.footerRow}>
        <Text style={styles.footerText}>{question}</Text>
        <TextLink label={action} onPress={onPress} />
      </View>
      <LegalNote />
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: Auth.dangerSurface,
    borderRadius: LXShape.md,
    padding: 13,
  },
  bannerText: { flex: 1, fontSize: 14, lineHeight: 20, color: Auth.danger },
  link: { fontSize: 15, fontWeight: '700', color: Auth.goldText },
  footer: { marginTop: 32, gap: 14, alignItems: 'center' },
  footerRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  footerText: { fontSize: 15, color: Auth.muted },
  legal: { alignSelf: 'center', fontSize: 13, lineHeight: 20, color: Auth.muted, textAlign: 'center', maxWidth: 320 },
  legalLink: { color: Auth.goldText, fontWeight: '600', textDecorationLine: 'underline' },
});
