import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Pressable } from '@/components/pressable';
import { Surface } from '@/components/surface';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/theme';

/**
 * Two or three choices in a pill track with the chosen one raised (Following/Feed, Map/Search, List/Map, Dine-in/Takeout/Delivery).
 * glass: a glass track, for over the map. hug: segments fit their text instead of sharing the width.
 * optional: tapping the chosen one clears it.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  glass = false,
  hug = false,
  optional = false,
  label,
  style,
}: {
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (value: T | null) => void;
  glass?: boolean;
  hug?: boolean;
  optional?: boolean;
  label?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const segments = options.map((o) => {
    const on = o.value === value;
    return (
      <Pressable
        key={o.value}
        onPress={() => onChange(on && optional ? null : o.value)}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        style={[styles.segment, hug ? styles.hug : styles.fill, on && [styles.on, { backgroundColor: theme.paper }]]}>
        <ThemedText type="small" style={{ opacity: on ? 1 : 0.75, fontWeight: on ? '600' : '400' }} numberOfLines={1}>
          {o.label}
        </ThemedText>
      </Pressable>
    );
  });

  if (glass) return <Surface style={[styles.track, style]}>{segments}</Surface>;
  return (
    <View style={[styles.track, { backgroundColor: theme.card }, style]} accessibilityRole="tablist" accessibilityLabel={label}>
      {segments}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', padding: 4, borderRadius: 999 },
  segment: { alignItems: 'center', justifyContent: 'center', paddingVertical: 9, borderRadius: 999 },
  fill: { flex: 1 },
  hug: { paddingHorizontal: 18 },
  on: { boxShadow: '0 1px 4px rgba(58, 22, 18, 0.14)' },
});
