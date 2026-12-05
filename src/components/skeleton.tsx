import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/theme';

/** Grey placeholder shapes that gently pulse while a screen's data loads. One animation per skeleton, not per shape. */
export function Skeleton({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const still = useReducedMotion();
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (!still) opacity.value = withRepeat(withTiming(0.45, { duration: 800, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [still, opacity]);
  const pulse = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View style={[styles.gap, style, pulse]} accessible accessibilityLabel="Loading" accessibilityRole="progressbar">
      {children}
    </Animated.View>
  );
}

/** One placeholder shape. */
export function Bone({ w = '100%', h = 14, r = 8, style }: { w?: DimensionValue; h?: number; r?: number; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return <View style={[{ width: w, height: h, borderRadius: r, backgroundColor: theme.paper }, style]} />;
}

/** Rows with a thumbnail (or round avatar) and two lines: people, spots, notifications, comments. */
export function SkeletonRows({ count = 6, round = false }: { count?: number; round?: boolean }) {
  return (
    <Skeleton>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={styles.row}>
          <Bone w={48} h={48} r={round ? 24 : 14} />
          <View style={styles.lines}>
            <Bone w={i % 2 ? '55%' : '70%'} />
            <Bone w="40%" h={11} />
          </View>
        </View>
      ))}
    </Skeleton>
  );
}

/** Big tiles, like the sip feed. */
export function SkeletonCards({ count = 3, height = 240 }: { count?: number; height?: number }) {
  return (
    <Skeleton>
      {Array.from({ length: count }, (_, i) => (
        <Bone key={i} h={height} r={24} />
      ))}
    </Skeleton>
  );
}

/** A detail page: hero, title, a few lines and rows. */
export function SkeletonPage({ hero = 220, style }: { hero?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <Skeleton style={style}>
      {hero > 0 && <Bone h={hero} r={24} />}
      <Bone w="65%" h={26} r={10} />
      <Bone w="40%" />
      <View style={styles.row}>
        <Bone w="31%" h={64} r={16} />
        <Bone w="31%" h={64} r={16} />
        <Bone w="31%" h={64} r={16} />
      </View>
      <Bone />
      <Bone w="85%" />
      <Bone w="60%" />
    </Skeleton>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, justifyContent: 'space-between' },
  lines: { flex: 1, gap: 8 },
});
