import { StyleSheet, Text, View } from 'react-native';

import { Pressable } from '@/components/pressable';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/theme';

const SIZE = 34;

/** 0.5-5 in half steps. Tap the left half of a star for a half, the right half for a full star. */
export function StarRating({ label, value, onChange }: { label: string; value: number | null; onChange: (value: number | null) => void }) {
  const theme = useTheme();
  const v = value ?? 0;
  const step = (delta: number) => onChange(Math.min(5, Math.max(0.5, v + delta)));

  return (
    <View style={styles.line}>
      <View style={styles.header}>
        <ThemedText>{label}</ThemedText>
        {value !== null && (
          <Pressable onPress={() => onChange(null)} accessibilityRole="button" accessibilityLabel={`Clear ${label}`} hitSlop={8}>
            <ThemedText type="small">Clear</ThemedText>
          </Pressable>
        )}
      </View>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: value === null ? 'Not rated' : `${value} of 5 stars` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 0.5 : -0.5)}
        style={styles.row}>
        {[1, 2, 3, 4, 5].map((n) => {
          const fill = Math.max(0, Math.min(1, v - (n - 1))); // 0, 0.5 or 1
          return (
            <View key={n} style={styles.star}>
              <Text style={[styles.glyph, { color: theme.text + '26' }]}>★</Text>
              <View style={[styles.fill, { width: SIZE * fill }]}>
                <Text style={[styles.glyph, { color: theme.star }]}>★</Text>
              </View>
              <Pressable style={[styles.half, { left: 0 }]} onPress={() => onChange(n - 0.5)} />
              <Pressable style={[styles.half, { right: 0 }]} onPress={() => onChange(n)} />
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Label (and Clear) on the left, stars on the right, like the design's Rating card.
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 6 },
  header: { flex: 1, alignItems: 'flex-start', gap: 2 },
  row: { flexDirection: 'row' },
  star: { width: SIZE, height: SIZE },
  glyph: { width: SIZE, fontSize: 28, lineHeight: SIZE, textAlign: 'center' },
  fill: { position: 'absolute', top: 0, left: 0, bottom: 0, overflow: 'hidden' },
  half: { position: 'absolute', top: 0, bottom: 0, width: SIZE / 2 },
});
