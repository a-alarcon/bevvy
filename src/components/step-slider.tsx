import { useState } from 'react';
import { StyleSheet, View, type AccessibilityActionEvent, type GestureResponderEvent } from 'react-native';

import { useTheme } from '@/theme';

const KNOB = 28;

/**
 * A slider that follows your finger and settles on the nearest of `steps` when you let go (onboarding's "How sweet?").
 * Tapping the track jumps there too. VoiceOver can swipe up and down through the steps.
 */
export function StepSlider({
  steps,
  value,
  onChange,
  label,
  from,
  to,
}: {
  steps: number[];
  value: number;
  onChange: (v: number) => void;
  label: string;
  from: string; // track colors, left to right
  to: string;
}) {
  const theme = useTheme();
  const [width, setWidth] = useState(1);
  const [drag, setDrag] = useState<number | null>(null); // 0..1 while your finger is down

  // The track fills the slider edge to edge, so x is the same whether the finger landed on the track or around it.
  const at = (e: GestureResponderEvent) => Math.min(1, Math.max(0, e.nativeEvent.locationX / width));
  const settle = (t: number) => {
    onChange(steps[Math.round(t * (steps.length - 1))]);
    setDrag(null);
  };

  const index = Math.max(0, steps.indexOf(value));
  const t = drag ?? index / (steps.length - 1);
  const step = (by: number) => onChange(steps[Math.min(steps.length - 1, Math.max(0, index + by))]);

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width || 1)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false} // keep the drag when the page would like to scroll
      onResponderGrant={(e) => setDrag(at(e))}
      onResponderMove={(e) => setDrag(at(e))}
      onResponderRelease={(e) => settle(at(e))}
      onResponderTerminate={() => settle(t)}
      style={styles.hit}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min: steps[0], max: steps[steps.length - 1], now: value, text: `${value}%` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e: AccessibilityActionEvent) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}>
      <View style={[styles.track, { experimental_backgroundImage: `linear-gradient(to right, ${from}, ${to})` }]} />
      <View pointerEvents="none" style={[styles.knob, { left: `${t * 100}%`, backgroundColor: theme.paper, borderColor: theme.primary }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  // Tall enough to grab easily; the track sits in the middle, inset so the knob's ends stay on screen.
  hit: { height: 44, justifyContent: 'center', marginHorizontal: KNOB / 2 },
  track: { height: 8, borderRadius: 4 },
  knob: {
    position: 'absolute',
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    marginLeft: -KNOB / 2,
    borderWidth: 2,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
});
