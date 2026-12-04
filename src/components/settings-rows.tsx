import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Children, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Chevron } from '@/components/chevron';
import { Pressable } from '@/components/pressable';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/theme';

/** A small uppercase label over a rounded card of rows with thin lines between them (design p.90–94). */
export function SettingsGroup({ label, children }: { label?: string; children: ReactNode }) {
  const theme = useTheme();
  const rows = Children.toArray(children);
  return (
    <View style={styles.group}>
      {label && (
        <ThemedText type="small" style={styles.label}>
          {label}
        </ThemedText>
      )}
      <View style={[styles.card, { backgroundColor: theme.card }]}>
        {rows.map((r, i) => (
          <View key={i} style={i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.text + '22' }}>
            {r}
          </View>
        ))}
      </View>
    </View>
  );
}

/** An icon in a soft rounded square, a label (and maybe a line under it), a value, and a chevron when it opens something (right={null} hides it). */
export function SettingsRow({
  icon,
  label,
  sub,
  value,
  onPress,
  danger = false,
  right,
}: {
  icon?: SymbolViewProps['name'];
  label: string;
  sub?: string;
  value?: string;
  onPress?: () => void;
  danger?: boolean;
  right?: ReactNode;
}) {
  const theme = useTheme();
  const color = danger ? theme.error : theme.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={[label, value].filter(Boolean).join(', ')}
      style={styles.row}>
      {icon && (
        <View style={[styles.icon, { backgroundColor: color + '14' }]}>
          <SymbolView name={icon} size={18} tintColor={color} />
        </View>
      )}
      <View style={styles.flex}>
        <ThemedText style={danger && { color }}>{label}</ThemedText>
        {sub && <ThemedText type="small">{sub}</ThemedText>}
      </View>
      {value && (
        <ThemedText type="small" numberOfLines={1} style={styles.value}>
          {value}
        </ThemedText>
      )}
      {right}
      {onPress && right === undefined && <Chevron />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  group: { gap: 8 },
  label: { textTransform: 'uppercase', letterSpacing: 1, fontSize: 12, paddingHorizontal: 4 },
  card: { borderRadius: 18, paddingHorizontal: 16, paddingVertical: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8 },
  icon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  value: { maxWidth: '45%' },
});
