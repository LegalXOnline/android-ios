/**
 * SearchBar — Bordered search row with clear button.
 *
 * Presentation-only: does NOT submit queries itself.
 *
 * Used on: Home (SCR-01), Lawyer Search/Filters (SCR-08).
 */
import { SymbolView } from 'expo-symbols';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Colors, LX, LXShape, Spacing, Typography } from '@theme';

interface SearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  onClear?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function SearchBar({
  value,
  onChangeText,
  placeholder = 'Search…',
  onClear,
  style,
  testID,
}: SearchBarProps) {
  const showClear = value.length > 0 && Boolean(onClear);

  return (
    <View style={[styles.container, style]}>
      {/* Search icon — left side */}
      <SymbolView
        name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
        size={18}
        tintColor={Colors.textSecondary}
        style={styles.searchIcon}
      />

      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={Colors.textSecondary}
        style={styles.input}
        returnKeyType="search"
        clearButtonMode="never" // We use our own clear button
        testID={testID}
        accessibilityLabel={placeholder}
        accessibilityRole="search"
      />

      {/* Clear button — only shown when input has text */}
      {showClear && (
        <Pressable
          onPress={onClear}
          style={({ pressed }) => [styles.clearButton, pressed && styles.clearPressed]}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <SymbolView
            name={{ ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' }}
            size={16}
            tintColor={Colors.textSecondary}
          />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    // A tonal field rather than a bordered white one: on a cream ground a
    // hairline box reads as a disabled input.
    minHeight: 56,
    borderRadius: LXShape.xl,
    backgroundColor: LX.surfaceRaised,
    paddingHorizontal: Spacing.lg,
    gap: Spacing.md,
  },
  searchIcon: {
    flexShrink: 0,
  },
  input: {
    flex: 1,
    ...Typography.body,
    color: Colors.ink,
    paddingVertical: Spacing.sm,
  },
  clearButton: {
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearPressed: {
    opacity: 0.6,
  },
});
