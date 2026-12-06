import { useEffect, useState, type ReactNode } from 'react';
import { Modal, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { Pressable } from '@/components/pressable';
import { useTheme } from '@/theme';

const CLOSE_DRAG = 100; // pulled this far down, or flicked, and it closes
const CLOSE_SPEED = 500;

/** A cream sheet that slides up over a dimmed page; tap outside or drag it down to close (design p.103–104). */
export function BottomSheet({
  visible,
  onClose,
  label,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  label: string;
  children: ReactNode;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  // Stays mounted after `visible` turns false, until the slide-out finishes.
  const [mounted, setMounted] = useState(visible);
  const y = useSharedValue(height); // sheet offset: 0 open, `height` fully off screen
  const flung = useSharedValue(false); // a drag already sent it off screen; don't restart the slide

  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (!mounted) return;
    if (visible) {
      flung.set(false);
      y.set(withTiming(0, { duration: 280, easing: Easing.out(Easing.cubic) }));
    } else if (!flung.get())
      y.set(
        withTiming(height, { duration: 200, easing: Easing.in(Easing.cubic) }, (done) => {
          if (done) scheduleOnRN(setMounted, false);
        }),
      );
  }, [visible, mounted, height, y, flung]);

  const pan = usePanGesture({
    activeOffsetY: [-10000, 4], // only a downward pull drags it
    onUpdate: (e) => {
      'worklet';
      y.set(e.translationY > 0 ? e.translationY : e.translationY * 0.15); // a little give upward
    },
    onDeactivate: (e) => {
      'worklet';
      if (e.translationY > CLOSE_DRAG || e.velocityY > CLOSE_SPEED) {
        // Leave right away, on this thread, at the finger's speed (never slower than a quick slide).
        const speed = Math.max(e.velocityY, 1500);
        const duration = Math.min(220, Math.max(90, ((height - y.get()) / speed) * 1000));
        flung.set(true);
        y.set(
          withTiming(height, { duration, easing: Easing.out(Easing.quad) }, (done) => {
            if (done) scheduleOnRN(setMounted, false);
          }),
        );
        scheduleOnRN(onClose);
      } else y.set(withSpring(0, { damping: 22, stiffness: 260 }));
    },
  });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const scrimStyle = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [0, height * 0.6], [1, 0], 'clamp') }));

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose}>
      <GestureHandlerRootView style={styles.flex}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, scrimStyle]}>
          <Pressable style={styles.flex} onPress={onClose} accessibilityLabel={`Close ${label}`} />
        </Animated.View>
        <View style={styles.flex} pointerEvents="none" />
        <GestureDetector gesture={pan}>
          <Animated.View
            style={[styles.sheet, { backgroundColor: theme.bg, paddingBottom: insets.bottom + 16 }, sheetStyle]}
            accessibilityViewIsModal>
            <View style={[styles.handle, { backgroundColor: theme.text + '26' }]} />
            {children}
          </Animated.View>
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrim: { backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 8, gap: 12, maxHeight: '85%' },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, marginBottom: 4 },
});
