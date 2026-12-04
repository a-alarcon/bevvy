import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Chevron } from '@/components/chevron';
import { Pressable } from '@/components/pressable';
import { useTheme } from '@/theme';

/** Steps from email to the last onboarding question: email + code, profile, what you love, location, follow friends. */
export const SETUP_STEPS = 5;

/**
 * Round back button, then thin bars showing how far through setup you are (design p.4–9).
 * step is 0-based; no onBack leaves the button's space empty so the bars stay in the same place.
 */
export function SetupProgress({ step, onBack, right }: { step: number; onBack?: () => void; right?: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.top}>
      <Pressable
        onPress={onBack}
        disabled={!onBack}
        accessibilityRole="button"
        accessibilityLabel="Back"
        accessibilityElementsHidden={!onBack}
        hitSlop={8}
        style={[styles.circle, { backgroundColor: theme.card, opacity: onBack ? 1 : 0 }]}>
        <Chevron back />
      </Pressable>
      <View style={styles.bars} accessible accessibilityLabel={`Step ${step + 1} of ${SETUP_STEPS}`}>
        {Array.from({ length: SETUP_STEPS }, (_, i) => (
          <View key={i} style={[styles.bar, { backgroundColor: i <= step ? theme.primary : theme.text + '22' }]} />
        ))}
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 44, marginBottom: 8 },
  circle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  bars: { flex: 1, flexDirection: 'row', gap: 6, maxWidth: 260 },
  bar: { flex: 1, height: 4, borderRadius: 2 },
});
