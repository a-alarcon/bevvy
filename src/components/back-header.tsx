import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable } from '@/components/pressable';
import { ThemedText } from '@/components/themed-text';
import { fonts, useTheme } from '@/theme';

/** Round back button with a centered serif title, as on the design's pushed screens. */
export function BackHeader({ title, right }: { title: string; right?: ReactNode }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
      <Pressable
        onPress={() => router.back()}
        accessibilityRole="button"
        accessibilityLabel="Back"
        hitSlop={8}
        style={[styles.circle, { backgroundColor: theme.card }]}>
        <ThemedText style={styles.chevron}>‹</ThemedText>
      </Pressable>
      <ThemedText style={styles.title} accessibilityRole="header">
        {title}
      </ThemedText>
      {right ?? <View style={styles.circle} />}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 8 },
  circle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  chevron: { fontSize: 28, lineHeight: 30 },
  title: { fontFamily: fonts.serif, fontSize: 18, fontWeight: '600' },
});
