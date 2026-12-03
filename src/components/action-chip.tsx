import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * A pill button with an icon that shrinks a little while pressed and springs back (cafe page actions).
 * active tints it with activeColor, e.g. a filled heart once favorited.
 */
export function ActionChip({
  icon,
  label,
  onPress,
  active = false,
  activeColor,
  disabled,
  accessibilityLabel,
}: {
  icon: SymbolViewProps['name'];
  label: string;
  onPress: () => void;
  active?: boolean;
  activeColor?: string;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const theme = useTheme();
  const scale = useSharedValue(1);
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const tint = active && activeColor ? activeColor : theme.text;

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={() => {
        scale.set(withSpring(0.92, { damping: 15, stiffness: 400 }));
      }}
      onPressOut={() => {
        scale.set(withSpring(1, { damping: 12, stiffness: 300 }));
      }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: active, disabled }}
      style={[styles.chip, { backgroundColor: active && activeColor ? activeColor + '2E' : theme.card }, pressStyle]}>
      <SymbolView name={icon} size={16} tintColor={tint} />
      <ThemedText type="small" style={{ opacity: 1, fontWeight: '600' }}>
        {label}
      </ThemedText>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20 },
});
