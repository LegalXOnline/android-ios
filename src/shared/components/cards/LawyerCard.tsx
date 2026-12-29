/**
 * LawyerCard — the directory listing card.
 *
 * A white card on the warm ground with a hairline rather than a shadow, and
 * the three ways to talk as one connected group. The buttons open the profile
 * on that mode rather than starting a consultation from here: starting one
 * holds credit, and nobody should be billed from a list row without first
 * seeing the rate against their balance.
 */
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { LX, LXShape, LXType } from '@theme';

import { Badge } from '../primitives/Badge';
import { ConnectedGroup, type ConnectedOption } from '../primitives/ConnectedGroup';
import { CookieShape } from '../primitives/CookieShape';
import { Icon } from '../primitives/Icon';
import { tonalColors, type TonalTone } from '../primitives/TonalIcon';

export interface LawyerCardData {
  id: string;
  name: string;
  photo_url: string | null;
  experience_years: number;
  rating_avg: number;
  review_count: number;
  languages: string[];
  practice_areas: string[];
  /** Per-minute rates in INR */
  fee_chat: number;
  fee_voice: number;
  fee_video: number;
  is_available_now: boolean;
}

export type ConsultMode = 'chat' | 'voice' | 'video';

export interface LawyerCardProps {
  lawyer: LawyerCardData;
  onPress: () => void;
  onFavouritePress: () => void;
  /** Opens the profile with this mode already chosen. */
  onModePress?: (mode: ConsultMode) => void;
  isFavourited?: boolean;
  /** Tints the avatar; cycled by the list so neighbours differ. */
  tone?: TonalTone;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const MODES: ConnectedOption<ConsultMode>[] = [
  { value: 'chat', icon: 'chat' },
  { value: 'voice', icon: 'phone' },
  { value: 'video', icon: 'video' },
];

export const LawyerCard = memo(function LawyerCard({
  lawyer,
  onPress,
  onFavouritePress,
  onModePress,
  isFavourited = false,
  tone = 'gold',
  style,
  testID,
}: LawyerCardProps) {
  const initials =
    lawyer.name
      .replace(/^Adv\.?\s*/i, '')
      .split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'LX';

  const avatar = tonalColors(tone);
  const offline = !lawyer.is_available_now;

  // The cheapest way in is what the card advertises; the profile breaks the
  // three rates out.
  const fromFee = Math.min(lawyer.fee_chat, lawyer.fee_voice, lawyer.fee_video);

  return (
    <View style={[styles.card, style]} testID={testID}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${lawyer.name}, view profile`}
        style={styles.head}
      >
        <CookieShape size={56} color={avatar.bg}>
          <Text style={[styles.initials, { color: avatar.fg }]}>{initials}</Text>
        </CookieShape>

        <View style={styles.identity}>
          <Text style={styles.name} numberOfLines={1}>
            {lawyer.name}
          </Text>
          {/* An empty line where there is nothing to say makes the card look broken. */}
          <Text style={styles.areas} numberOfLines={1}>
            {[lawyer.practice_areas.slice(0, 2).join(' · '), lawyer.experience_years > 0 && `${lawyer.experience_years} yrs`]
              .filter(Boolean)
              .join(' · ')}
          </Text>

          <View style={styles.badges}>
            <Badge label={offline ? 'Offline' : 'Online'} variant={offline ? 'offline' : 'online'} />
            {lawyer.languages.slice(0, 2).map((language) => (
              <Badge key={language} label={language} variant="tonal" />
            ))}
          </View>
        </View>
      </Pressable>

      <Pressable
        onPress={onFavouritePress}
        accessibilityRole="button"
        accessibilityLabel={`${isFavourited ? 'Remove' : 'Save'} ${lawyer.name}`}
        hitSlop={6}
        style={styles.save}
      >
        <Icon name="heart" size={24} color={isFavourited ? LX.danger : LX.inkMuted} filled={isFavourited} />
      </Pressable>

      <View style={styles.foot}>
        <View style={styles.fee}>
          <Text style={styles.feeAmount}>₹{fromFee}</Text>
          <Text style={styles.feeUnit}>/min</Text>
        </View>

        <ConnectedGroup
          variant="compact"
          options={offline ? MODES.map((m) => ({ ...m, disabled: true })) : MODES}
          onChange={(mode) => onModePress?.(mode)}
          accessibilityLabelFor={(option) => `${option.value} with ${lawyer.name}`}
        />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: LX.surface,
    borderWidth: 1,
    borderColor: LX.border,
    borderRadius: LXShape.lg,
    padding: 16,
    gap: 12,
  },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingRight: 48 },
  initials: { fontSize: 19, fontWeight: '500' },
  identity: { flex: 1, gap: 2, minWidth: 0 },
  name: { ...LXType.sectionTitle, color: LX.ink },
  areas: { ...LXType.bodySmall, color: LX.inkMuted },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  save: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  fee: { flexDirection: 'row', alignItems: 'baseline', gap: 2 },
  feeAmount: { ...LXType.title, color: LX.ink },
  feeUnit: { ...LXType.bodySmall, color: LX.inkMuted },
});
