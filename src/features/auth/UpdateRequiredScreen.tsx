import Constants from 'expo-constants';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { BackHandler, Linking, Platform, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton, SafeScreenWrapper, TonalIcon } from '@shared/components';
import { LX, LXType } from '@theme';

const PACKAGE = Constants.expoConfig?.android?.package ?? 'com.legalx.mobile';

function openStore() {
  Linking.openURL(`market://details?id=${PACKAGE}`).catch(() =>
    // A phone without the Play Store app still has a browser.
    Linking.openURL(`https://play.google.com/store/apps/details?id=${PACKAGE}`).catch(() => undefined),
  );
}

/** Nothing behind it and no way past it: this build no longer works with the server. */
export function UpdateRequiredScreen() {
  useEffect(() => {
    // It can take the place of the gate that hides the splash.
    SplashScreen.hideAsync().catch(() => undefined);
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      BackHandler.exitApp();
      return true;
    });
    return () => back.remove();
  }, []);

  return (
    <SafeScreenWrapper>
      <View style={styles.screen}>
        <TonalIcon icon="shieldCheck" size={72} tone="gold" iconSize={34} />
        <Text style={styles.title} accessibilityRole="header">
          Please update
        </Text>
        <Text style={styles.body}>
          This version of LegalX is too old to work safely. Your orders and your wallet are as you left them.
        </Text>
        {Platform.OS === 'android' ? (
          <PrimaryButton label="Update on Play Store" onPress={openStore} style={styles.button} />
        ) : (
          <Text style={styles.body}>Open the App Store and update LegalX to continue.</Text>
        )}
      </View>
    </SafeScreenWrapper>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 32 },
  title: { ...LXType.headlineSmall, color: LX.ink },
  body: { ...LXType.bodyMedium, color: LX.inkMuted, textAlign: 'center' },
  button: { alignSelf: 'stretch', marginTop: 12 },
});
