import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { LX, LXType } from '@theme';

import { PrimaryButton } from '../primitives/PrimaryButton';
import { TonalIcon } from '../primitives/TonalIcon';

interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function ErrorState({
  title = 'Something went wrong',
  description = 'We encountered an error loading this information. Please check your connection and try again.',
  onRetry,
  style,
}: ErrorStateProps) {
  return (
    <View style={[styles.container, style]}>
      <TonalIcon icon="warning" size={72} tone="danger" iconSize={32} />

      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>

      {onRetry && (
        <PrimaryButton
          label="Try again"
          onPress={onRetry}
          style={styles.button}
          testID="error-retry-button"
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingVertical: 48,
    paddingHorizontal: 32,
  },
  title: { ...LXType.sectionTitle, color: LX.ink, textAlign: 'center' },
  description: { ...LXType.bodyMedium, color: LX.inkMuted, textAlign: 'center' },
  button: { alignSelf: 'stretch' },
});
