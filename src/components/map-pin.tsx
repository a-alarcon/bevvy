import { SymbolView } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/theme';

/**
 * A teardrop pin with a thin ring, for Marker children. label shows in the middle instead of the cup
 * (Explore puts the rating there); count adds a small badge (e.g. your visits).
 */
export function MapPin({ color, size = 34, count, label }: { color: string; size?: number; count?: number; label?: string }) {
  const theme = useTheme();
  const ink = theme.onDrink; // reads on every drink color, light and dark
  return (
    <View style={[styles.pin, { paddingBottom: tipBelow(size) }]}>
      <View style={{ width: size, height: size }}>
        {/* A square with three round corners, turned 45° so the square corner points down. */}
        <View
          style={[
            StyleSheet.absoluteFill,
            styles.drop,
            { backgroundColor: color, borderColor: ink, borderRadius: size / 2, borderBottomRightRadius: 2 },
          ]}
        />
        <View style={[StyleSheet.absoluteFill, styles.center]}>
          {label ? (
            <ThemedText style={[styles.label, { color: ink, fontSize: size * 0.36, lineHeight: size * 0.44 }]}>{label}</ThemedText>
          ) : (
            <SymbolView name={{ ios: 'cup.and.saucer.fill', android: 'local_cafe' }} size={size * 0.4} tintColor={ink} />
          )}
        </View>
      </View>
      {count !== undefined && count > 1 && (
        <View style={[styles.badge, { backgroundColor: theme.bg, borderColor: color }]}>
          <ThemedText style={[styles.count, { color: theme.text }]}>{count}</ThemedText>
        </View>
      )}
    </View>
  );
}

// No padding around the pin: Apple Maps sized the marker without it and drew the pin that much right and down
// (measured 6pt both ways), so the view is exactly the drop and the badge and shadow hang outside it.
// shortcut: Android draws markers as a picture of the view, so the badge and shadow may be cut off there.
/** How far the turned square's point reaches below its box: half the diagonal minus half the side. */
const tipBelow = (size: number) => size * (Math.SQRT1_2 - 0.5);

/**
 * Marker props that put the pin's point, not its middle, on the spot. Android reads `anchor`; Apple Maps on
 * iPhone ignores it and centers the view unless given `centerOffset`. Pass the same size as the MapPin.
 */
export function pinAnchor(size = 34) {
  const height = size + tipBelow(size); // the point is the view's bottom edge
  return { anchor: { x: 0.5, y: 1 }, centerOffset: { x: 0, y: -height / 2 } };
}

const styles = StyleSheet.create({
  pin: { alignItems: 'center' },
  drop: { borderWidth: 2, transform: [{ rotate: '45deg' }], boxShadow: '0 2px 6px rgba(0, 0, 0, 0.22)' },
  center: { alignItems: 'center', justifyContent: 'center' },
  label: { fontWeight: '800', letterSpacing: -0.3 },
  badge: {
    position: 'absolute',
    top: -6,
    right: -6,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: { fontSize: 10, lineHeight: 12, fontWeight: '800' },
});
