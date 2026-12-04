import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { fonts, useTheme } from '@/theme';

/** The title row at the top of each tab (Home, Explore, Log, Activity, Profile), so they all line up the same. */
export function TabHeader({ title, right, brand = false }: { title: string; right?: ReactNode; brand?: boolean }) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <ThemedText style={[styles.title, brand && { color: theme.pink }]} accessibilityRole="header" numberOfLines={1}>
        {title}
      </ThemedText>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44 },
  // The small inset lines the first letter up with the rounded pills and cards below rather than their outer edge.
  title: { flexShrink: 1, fontFamily: fonts.serif, fontSize: 34, lineHeight: 40, fontWeight: '700', paddingLeft: 2 },
});
