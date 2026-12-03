import { StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/pressable';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/theme';

/** Pick any number of tags, up to `max`. */
export function TagPicker({
  label,
  options,
  value,
  onChange,
  max,
}: {
  label: string;
  options: readonly string[];
  value: string[];
  onChange: (tags: string[]) => void;
  max: number;
}) {
  const theme = useTheme();
  const full = value.length >= max;

  return (
    <View style={styles.gap} accessibilityLabel={label}>
      <ThemedText style={{ fontWeight: '600' }}>
        {label} <ThemedText type="small">(optional)</ThemedText>
      </ThemedText>
      <View style={styles.wrap}>
        {options.map((tag) => {
          const selected = value.includes(tag);
          const disabled = full && !selected;
          return (
            <Pressable
              key={tag}
              onPress={() => onChange(selected ? value.filter((t) => t !== tag) : [...value, tag])}
              disabled={disabled}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected, disabled }}
              style={[
                styles.chip,
                { borderColor: theme.text + '33', backgroundColor: selected ? theme.primary : theme.card, opacity: disabled ? 0.4 : 1 },
              ]}>
              <ThemedText type="small" style={{ opacity: 1, color: selected ? theme.onPrimary : theme.text }}>
                {tag}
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
