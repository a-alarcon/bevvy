import { StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/pressable';
import { FieldLabel } from '@/components/field-label';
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
      <FieldLabel>{label}</FieldLabel>
      <View style={styles.wrap}>
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(selected && optional ? null : o.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={[styles.chip, { backgroundColor: selected ? theme.primary : theme.text + '12' }]}>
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
  chip: { borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8, minHeight: 36, justifyContent: 'center' },
});
