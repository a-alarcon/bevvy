import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { fonts, useTheme } from '@/theme';

const MIN = 700; // ms of splash at least, so a fast load still shows the wave once
const WAVE = 300; // half a bob
const WAVE_GAP = 120; // each dot starts its bob this much after the one before, so it reads as a wave
const SETTLE = 260; // the wave eases to rest before anything flies
const STAGGER = 80;
const RISE = 900; // up and down travel: quick lift, long glide
const DRIFT = 1100; // sideways travel, slower than the rise, so each path curves
const BLOOM_AT = 350; // into the flight, the dot starts swelling into its circle
const BLOOM = 900;
const HOLD = 200; // circles rest in place this long before the fade
const FADE = 450;
const LAST = 4; // the latest circle's place in the stagger
const outQuint = Easing.bezier(0.22, 1, 0.36, 1);
const inOutCubic = Easing.bezier(0.65, 0, 0.35, 1);
const softBack = Easing.bezier(0.34, 1.3, 0.64, 1); // a whisper of overshoot as the circle lands
const DOT = 9;

/**
 * Launch animation (design p.1–3): while the app loads, the splash's four drink dots ripple like a wave. Once `ready`,
 * they fly out and grow into the welcome screen's circles, then everything fades to reveal the app.
 */
export function Intro({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const theme = useTheme();
  const { width: w, height: h } = useWindowDimensions();
  const still = useReducedMotion();
  const fade = useSharedValue(1);
  const born = useRef(0);
  const [go, setGo] = useState(false);
  const done = useEffectEvent(onDone);

  useEffect(() => {
    born.current = Date.now();
  }, []);
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => setGo(true), Math.max(0, MIN - (Date.now() - born.current)));
    return () => clearTimeout(t);
  }, [ready]);
  useEffect(() => {
    if (!go) return;
    const out = still ? 0 : SETTLE + LAST * STAGGER + Math.max(DRIFT, BLOOM_AT + BLOOM) + HOLD;
    fade.set(withDelay(out, withTiming(0, { duration: FADE, easing: inOutCubic })));
    const t = setTimeout(done, out + FADE);
    return () => clearTimeout(t);
  }, [go, still, fade]);

  const style = useAnimatedStyle(() => ({ opacity: fade.value }));
  const row = (i: number) => ({ x: w / 2 + (i - 1.5) * 20, y: h * 0.88 });
  // Where each circle ends: centre as a share of the screen, size as a share of its width. order staggers the landings.
  const circle = (color: string, i: number | null, x: number, y: number, size: number, order = i ?? 2) => (
    <Circle
      key={color}
      color={color}
      wave={i}
      order={order}
      from={i === null ? null : row(i)}
      to={{ x: w * x, y: h * y }}
      d={w * size}
      go={go}
      still={still}
    />
  );

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: theme.bg }, style]} accessible accessibilityLabel="Bevvy is loading">
      {circle(theme.pink, null, 0.08, 0.36, 0.26)}
      {circle(theme.drink.matcha, 0, 0.17, 0.15, 0.18)}
      {circle(theme.drink.ube, 1, 0.81, 0.11, 0.12)}
      {circle(theme.drink.coffee, 2, 0.93, 0.3, 0.22)}
      {circle(theme.drink.hojicha, 3, 0.68, 0.465, 0.085)}
      {/* Not in p.3 (its buttons filled the bottom): two more bloom below so the frame stays balanced. */}
      {circle(theme.drink.fruitTea, null, 0.1, 0.8, 0.3, 3.5)}
      {circle(theme.drink.milkTea, null, 0.83, 0.7, 0.15, LAST)}
      {/* Last, so the logo always sits in front of the circles. */}
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <ThemedText style={[styles.logo, { color: theme.pink }]}>bevvy</ThemedText>
        <ThemedText style={styles.tagline}>Remember every sip</ThemedText>
      </View>
    </Animated.View>
  );
}

type CircleProps = {
  color: string;
  wave: number | null; // place in the splash row; null = no dot, it grows in place
  order: number;
  from: { x: number; y: number } | null;
  to: { x: number; y: number };
  d: number;
  go: boolean;
  still: boolean;
};

/** One circle: a splash dot bobbing in the wave (or nothing, for the in-place ones) that grows into place on `go`. */
function Circle({ color, wave, order, from, to, d, go, still }: CircleProps) {
  // Each 0 = splash dot, 1 = final circle. Separate so the path can arc and the dot blooms late.
  const rise = useSharedValue(0);
  const drift = useSharedValue(0);
  const bloom = useSharedValue(0);
  const bob = useSharedValue(0);

  useEffect(() => {
    if (wave === null || still) return;
    const half = (y: number) => withTiming(y, { duration: WAVE, easing: Easing.inOut(Easing.sin) });
    bob.set(withDelay(wave * WAVE_GAP, withRepeat(withSequence(half(-10), half(0)), -1)));
  }, [bob, wave, still]);
  useEffect(() => {
    if (!go || still) return;
    bob.set(withTiming(0, { duration: SETTLE, easing: Easing.out(Easing.sin) }));
    const at = SETTLE + order * STAGGER;
    rise.set(withDelay(at, withTiming(1, { duration: RISE, easing: outQuint })));
    drift.set(withDelay(at, withTiming(1, { duration: DRIFT, easing: inOutCubic })));
    bloom.set(withDelay(at + BLOOM_AT, withTiming(1, { duration: BLOOM, easing: softBack })));
  }, [go, still, bob, rise, drift, bloom, order]);

  const s0 = from ? DOT / d : 0;
  const dx = from ? from.x - to.x : 0;
  const dy = from ? from.y - to.y : 0;
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: dx * (1 - drift.value) },
      { translateY: dy * (1 - rise.value) + bob.value },
      { scale: s0 + (1 - s0) * bloom.value },
    ],
  }));
  return (
    <Animated.View
      style={[
        styles.circle,
        { backgroundColor: color, width: d, height: d, borderRadius: d / 2, left: to.x - d / 2, top: to.y - d / 2 },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', gap: 10 },
  // Same as the welcome screen's logo, so the hand-off lines up.
  logo: { fontFamily: fonts.serif, fontSize: 88, lineHeight: 100, fontWeight: '700' },
  tagline: { fontSize: 20, fontWeight: '500' },
  circle: { position: 'absolute' },
});
