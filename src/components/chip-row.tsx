import { StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/pressable';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/theme';

/** Pick one option. With `optional`, tapping the selected chip clears it. */
export function ChipRow<T extends string>({
  label,
  options,
  value,
  onChange,
  optional = false,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (value: T | null) => void;
  optional?: boolean;
}) {
  const theme = useTheme();

  return (
    <View style={styles.gap} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <ThemedText style={{ fontWeight: '600' }}>{label}</ThemedText>
      <View style={styles.wrap}>
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(selected && optional ? null : o.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={[
                styles.chip,
                { borderColor: theme.text + '33', backgroundColor: selected ? theme.primary : theme.card },
              ]}>
              <ThemedText type="small" style={{ opacity: 1, color: selected ? theme.onPrimary : theme.text }}>
                {o.label}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8, minHeight: 36, justifyContent: 'center' },
});
