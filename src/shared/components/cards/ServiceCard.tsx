/**
 * ServiceCard — one document service in the catalogue.
 *
 * The whole card is the tap target; the price is the thing people scan for,
 * so it sits on its own line in the title weight rather than inside the body
 * copy. Buying happens on the detail page, not here.
 */
import { memo } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { LX, LXShape, LXType } from '@theme';

import { Badge } from '../primitives/Badge';
import { SpringPressable } from '../primitives/Pressable';
import { TonalIcon, type TonalTone } from '../primitives/TonalIcon';

export interface ServiceCardProps {
  title: string;
  /** One-line description */
  description: string;
  /** e.g. "From ₹499" */
  priceLine: string;
  /** Category label — "Business", "Property". */
  tag?: string;
  /** Tints the icon; cycled by the list so neighbours differ. */
  tone?: TonalTone;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export const ServiceCard = memo(function ServiceCard({
  title,
  description,
  priceLine,
  tag,
  tone = 'gold',
  onPress,
  style,
  testID,
}: ServiceCardProps) {
  return (
    <SpringPressable
      onPress={onPress}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${priceLine}`}
      scaleTo={0.985}
      style={[styles.card, style]}
    >
      <View style={styles.head}>
        <TonalIcon icon="document" size={48} tone={tone} iconSize={24} />
        <View style={styles.text}>
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
          <Text style={styles.description} numberOfLines={2}>
            {description}
          </Text>
        </View>
      </View>

      <View style={styles.foot}>
        {/* Only a real price gets the price's weight. */}
        <Text style={priceLine.includes('₹') ? styles.price : styles.noPrice}>{priceLine}</Text>
        {tag ? <Badge label={tag} variant="tonal" /> : null}
      </View>
    </SpringPressable>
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
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  text: { flex: 1, gap: 2, minWidth: 0 },
  title: { ...LXType.sectionTitle, color: LX.ink },
  description: { ...LXType.bodySmall, color: LX.inkMuted },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  price: { ...LXType.title, color: LX.ink },
  noPrice: { ...LXType.bodyMedium, color: LX.inkMuted },
});
