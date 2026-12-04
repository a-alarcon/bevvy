import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Pressable } from '@/components/pressable';
import { Surface } from '@/components/surface';
import { ThemedText } from '@/components/themed-text';
import { dark, useTheme } from '@/theme';

// A quick glide that eases to a stop, with no overshoot or bounce.
const GLIDE = { duration: 220, easing: Easing.out(Easing.cubic) };
// Where each carryOver switch's pill last sat, so a switch drawn again on a new screen (Explore's Map/Search) slides from there.
const lastSpot = new Map<string, { x: number; width: number }>();

/**
 * Two or three choices in a pill track with the chosen one raised (Following/Feed, Map/Search, List/Map, Dine-in/Takeout/Delivery).
 * The raised pill slides to whichever you tap.
 * glass: a glass track, for over the map. hug: segments fit their text instead of sharing the width.
 * optional: tapping the chosen one clears it.
 * carryOver: a name for a switch that is drawn again on another screen; its pill slides over from where it was.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  glass = false,
  hug = false,
  optional = false,
  carryOver,
  label,
  style,
}: {
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (value: T | null) => void;
  glass?: boolean;
  hug?: boolean;
  optional?: boolean;
  carryOver?: string;
  label?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const [boxes, setBoxes] = useState<Partial<Record<T, { x: number; width: number }>>>({});
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  const shown = useSharedValue(0);
  const placed = useRef(false); // the first placement jumps; later ones slide

  const box = value === null ? undefined : boxes[value];
  useEffect(() => {
    if (!box) {
      shown.set(withTiming(0, { duration: 150 }));
      return;
    }
    if (placed.current) {
      x.set(withTiming(box.x, GLIDE));
      width.set(withTiming(box.width, GLIDE));
    } else {
      const from = carryOver ? lastSpot.get(carryOver) : undefined;
      x.set(from?.x ?? box.x);
      width.set(from?.width ?? box.width);
      if (from) {
        x.set(withTiming(box.x, GLIDE));
        width.set(withTiming(box.width, GLIDE));
      }
      placed.current = true;
    }
    if (carryOver) lastSpot.set(carryOver, box);
    shown.set(withTiming(1, { duration: 150 }));
  }, [box, x, width, shown, carryOver]);

  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }], width: width.get(), opacity: shown.get() }));

  const segments = options.map((o) => {
    const on = o.value === value;
    return (
      <Pressable
        key={o.value}
        onPress={() => onChange(on && optional ? null : o.value)}
        onLayout={(e) => {
          const { x: left, width: w } = e.nativeEvent.layout;
          setBoxes((b) => (b[o.value]?.x === left && b[o.value]?.width === w ? b : { ...b, [o.value]: { x: left, width: w } }));
        }}
        accessibilityRole="tab"
        accessibilityLabel={o.label}
        accessibilityState={{ selected: on }}
        style={[styles.segment, hug ? styles.hug : styles.fill]}>
        {/* Sized by an invisible bold copy, so turning bold doesn't resize the segment and shove what's beside it. */}
        <View>
          <ThemedText type="small" style={styles.sizer} numberOfLines={1} importantForAccessibility="no" accessibilityElementsHidden>
            {o.label}
          </ThemedText>
          <ThemedText
            type="small"
            style={[StyleSheet.absoluteFill, styles.label, { opacity: on ? 1 : 0.75, fontWeight: on ? '600' : '400' }]}
            numberOfLines={1}>
            {o.label}
          </ThemedText>
        </View>
      </Pressable>
    );
  });
  const track = (
    <>
      <Animated.View pointerEvents="none" style={[styles.pill, { backgroundColor: theme === dark ? theme.paper : theme.bg }, pill]} />
      {segments}
    </>
  );

  if (glass) return <Surface style={[styles.track, style]}>{track}</Surface>;
  return (
    <View style={[styles.track, { backgroundColor: theme.card }, style]} accessibilityRole="tablist" accessibilityLabel={label}>
      {track}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', padding: 4, borderRadius: 999 },
  segment: { alignItems: 'center', justifyContent: 'center', paddingVertical: 9, borderRadius: 999 },
  fill: { flex: 1 },
  hug: { paddingHorizontal: 18 },
  sizer: { fontWeight: '600', opacity: 0 },
  label: { textAlign: 'center' },
  // Layout x already includes the track's 4px padding, so the pill starts at left 0.
  pill: { position: 'absolute', top: 4, bottom: 4, left: 0, borderRadius: 999, boxShadow: '0 1px 4px rgba(58, 22, 18, 0.14)' },
});
