import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@providers/AuthProvider';
import { useIdentity, useProfile } from '@providers/ProfileProvider';
import {
  CookieShape,
  Icon,
  ListGroup,
  ListRow,
  PrimaryButton,
  SafeScreenWrapper,
  SecondaryButton,
  TonalIcon,
  type IconName,
  type TonalTone,
} from '@shared/components';
import { useGoBack } from '@shared/hooks/useGoBack';
import { LX, LXShape, LXType } from '@theme';

import { getWalletBalance, toCoins } from '@services/profile.service';

interface MenuItem {
  id: string;
  title: string;
  icon: IconName;
  tone: TonalTone;
  route: Href;
}

/** What the client has done — orders, calls, the things they saved. */
const ACTIVITY: MenuItem[] = [
  { id: 'orders', title: 'My Orders', icon: 'bookmark', tone: 'gold', route: '/profile/orders' },
  {
    id: 'consultations',
    title: 'My Consultations',
    icon: 'phone',
    tone: 'green',
    route: '/profile/call-history',
  },
  {
    id: 'saved-lawyers',
    title: 'Saved Lawyers',
    icon: 'heart',
    tone: 'blue',
    route: '/profile/favourites',
  },
  {
    id: 'saved-articles',
    title: 'Saved Articles',
    icon: 'knowledge',
    tone: 'amber',
    route: '/profile/saved-articles',
  },
];

/** How the account itself is run. */
const ACCOUNT: MenuItem[] = [
  {
    id: 'notifications',
    title: 'Notifications',
    icon: 'bell',
    tone: 'gold',
    route: '/profile/notifications',
  },
  { id: 'support', title: 'Support & Helpdesk', icon: 'help', tone: 'gold', route: '/profile/support' },
  { id: 'settings', title: 'Settings', icon: 'settings', tone: 'neutral', route: '/profile/settings' },
];

export function ProfileRootScreen() {
  const router = useRouter();
  const goBack = useGoBack();
  const { signOut } = useAuth();
  // The balance is the wallet's, not a fixture. Null until it arrives, so the
  // card shows a dash rather than a number nobody has earned.
  const [coins, setCoins] = useState<number | null>(null);
  const identity = useIdentity();
  const { refresh: refreshProfile } = useProfile();

  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  // Re-read on focus so a photo, a name or a balance changed elsewhere is
  // current the moment the user comes back.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      void refreshProfile();
      getWalletBalance()
        .then((w) => {
          if (!cancelled) setCoins(toCoins(w.spendablePaise));
        })
        .catch(() => undefined);
      return () => {
        cancelled = true;
      };
    }, [refreshProfile]),
  );

  const coinLabel = coins === null ? '—' : String(coins);

  const handleConfirmLogout = async () => {
    setSigningOut(true);
    try {
      // Clears the stored session; AuthGate sends us to onboarding once the
      // user is gone. Navigating on our own would only bounce straight back.
      await signOut();
    } finally {
      setSigningOut(false);
      setShowLogoutModal(false);
    }
  };

  return (
    <SafeScreenWrapper edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <Pressable
          onPress={goBack}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={styles.backButton}
        >
          <Icon name="chevronLeft" size={24} color={LX.ink} />
        </Pressable>
        <Text style={styles.headerTitle}>Account &amp; profile</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.identity}>
          <CookieShape size={96} color={LX.goldSoft}>
            <Text style={styles.initials}>{identity.initials}</Text>
          </CookieShape>

          <View style={styles.names}>
            <Text style={styles.name}>{identity.name || 'Your account'}</Text>
            <Text style={styles.email}>{identity.email}</Text>
          </View>

          <Pressable
            onPress={() => router.push('/profile/edit' as Href)}
            accessibilityRole="button"
            testID="edit-profile-button"
            style={({ pressed }) => [styles.editButton, pressed && styles.pressed]}
          >
            <Icon name="pencil" size={18} color={LX.onGoldSoft} />
            <Text style={styles.editLabel}>Edit profile</Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => router.push('/profile/lx-coins' as Href)}
          accessibilityRole="button"
          accessibilityLabel={`LX Coins balance ${coinLabel}`}
          style={({ pressed }) => [styles.balance, pressed && styles.pressed]}
        >
          <TonalIcon icon="plusCircle" size={56} tone="white" iconSize={26} />
          <View style={styles.balanceText}>
            <Text style={styles.balanceTitle}>LX Coins balance</Text>
            <Text style={styles.balanceSub}>View held &amp; available credits</Text>
          </View>
          <Text style={styles.balanceValue}>{coinLabel}</Text>
        </Pressable>

        <ListGroup>
          {ACTIVITY.map((item, i) => (
            <ListRow
              key={item.id}
              index={i}
              total={ACTIVITY.length}
              icon={item.icon}
              tone={item.tone}
              title={item.title}
              onPress={() => router.push(item.route)}
            />
          ))}
        </ListGroup>

        <ListGroup>
          {ACCOUNT.map((item, i) => (
            <ListRow
              key={item.id}
              index={i}
              total={ACCOUNT.length}
              icon={item.icon}
              tone={item.tone}
              title={item.title}
              onPress={() => router.push(item.route)}
            />
          ))}
        </ListGroup>

        <ListRow
          icon="logout"
          title="Log out"
          danger
          chevron={false}
          onPress={() => setShowLogoutModal(true)}
        />
      </ScrollView>

      <Modal
        visible={showLogoutModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLogoutModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Log out of LegalX?</Text>
            <Text style={styles.modalMessage}>
              You will need your email and password to sign back in.
            </Text>

            <View style={styles.modalActions}>
              <PrimaryButton
                label="Confirm log out"
                onPress={handleConfirmLogout}
                loading={signingOut}
                testID="confirm-logout-button"
              />
              <SecondaryButton
                label="Cancel"
                onPress={() => setShowLogoutModal(false)}
                testID="cancel-logout-button"
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeScreenWrapper>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 8, paddingTop: 8 },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: LXShape.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { ...LXType.title, color: LX.ink },

  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32, gap: 16 },
  pressed: { opacity: 0.85 },

  identity: { alignItems: 'center', gap: 12 },
  initials: { fontSize: 33, fontWeight: '500', color: LX.onGoldSoft },
  names: { alignItems: 'center' },
  name: { ...LXType.headlineSmall, color: LX.ink, textAlign: 'center' },
  email: { ...LXType.bodyMedium, color: LX.inkMuted },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    paddingHorizontal: 20,
    borderRadius: LXShape.full,
    backgroundColor: LX.goldSoft,
  },
  editLabel: { ...LXType.label, color: LX.onGoldSoft },

  balance: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: LXShape.xl,
    backgroundColor: LX.goldSofter,
  },
  balanceText: { flex: 1 },
  balanceTitle: { ...LXType.sectionTitle, color: LX.onGoldSofter },
  balanceSub: { ...LXType.bodySmall, color: LX.onGoldSofter },
  balanceValue: { ...LXType.headlineSmall, color: LX.onGoldSofter },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 0, 0, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: LX.bg,
    borderRadius: LXShape.xl,
    padding: 24,
    gap: 8,
  },
  modalTitle: { ...LXType.title, color: LX.ink },
  modalMessage: { ...LXType.bodyMedium, color: LX.inkMuted },
  modalActions: { gap: 12, marginTop: 16 },
});
