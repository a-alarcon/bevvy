import { useState, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { fonts, useTheme } from '@/theme';

/** The title row at the top of each tab (Home, Explore, Log, Activity, Profile), so they all line up the same. */
export function TabHeader({ title, right, brand = false }: { title: string; right?: ReactNode; brand?: boolean }) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <ThemedText style={[styles.title, brand && { color: theme.pink }]} accessibilityRole="header" numberOfLines={1}>
        {title}
      </ThemedText>
      {right}
    </View>
  );
}

/**
 * Twitter-style top: slides away as you scroll down, eases back as soon as you scroll up, and settles fully shown or hidden.
 * Spread `scroll` on an Animated.ScrollView, pad its content by `height`, and pass the result to <PinnedTop top={...}>.
 */
export function useHidingTop() {
  const insets = useSafeAreaInsets();
  const [height, setHeight] = useState(0);
  const shift = useSharedValue(0); // 0 = shown, -range = tucked behind the status-bar strip
  const range = useSharedValue(0);
  const last = useSharedValue(0);

  const settle = () => {
    'worklet';
    if (shift.value < 0 && shift.value > -range.value)
      shift.value = withTiming(shift.value > -range.value / 2 ? 0 : -range.value, { duration: 180 });
  };
  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      const y = e.contentOffset.y;
      const dy = y - last.value;
      last.value = y;
      const bottom = e.contentSize.height - e.layoutMeasurement.height;
      if (y <= 0) {
        shift.value = 0; // at the top and while pulling to refresh
      } else if (y < bottom) {
        shift.value = Math.min(0, Math.max(-range.value, shift.value - dy)); // past the bottom is the bounce: ignore it
      }
    },
    onEndDrag: settle,
    onMomentumEnd: settle,
  });
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: shift.value }] }));

  return {
    height,
    style,
    scroll: { onScroll, scrollEventThrottle: 16 },
    onLayout: (e: LayoutChangeEvent) => {
      range.set(e.nativeEvent.layout.height - insets.top);
      setHeight(e.nativeEvent.layout.height);
    },
    show: () => {
      shift.set(withTiming(0, { duration: 180 }));
    },
  };
}

/** Title and tabs floating over the page (Home, Activity). A strip keeps the status bar covered when they slide away. */
export function PinnedTop({ top, children }: { top: Pick<ReturnType<typeof useHidingTop>, 'style' | 'onLayout'>; children: ReactNode }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <>
      <Animated.View onLayout={top.onLayout} style={[styles.pinned, { paddingTop: insets.top + 8, backgroundColor: theme.bg }, top.style]}>
        {children}
      </Animated.View>
      <View style={[styles.strip, { height: insets.top, backgroundColor: theme.bg }]} />
    </>
  );
}

const styles = StyleSheet.create({
  // 12 below the tabs, matching the 12 the page starts with.
  pinned: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1, gap: 14, paddingHorizontal: 20, paddingBottom: 12 },
  strip: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44 },
  // The small inset lines the first letter up with the rounded pills and cards below rather than their outer edge.
  title: { flexShrink: 1, fontFamily: fonts.serif, fontSize: 34, lineHeight: 40, fontWeight: '700', paddingLeft: 2 },
});
