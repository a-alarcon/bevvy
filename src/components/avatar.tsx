import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { fonts, useTheme } from '@/theme';

// shortcut: initial on a pink circle; photos come with plan step 9.
export function Avatar({ name, size }: { name: string; size: number }) {
  const theme = useTheme();
  return (
    <View
      style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: theme.pink }]}
      accessible={false}>
      <ThemedText style={[styles.initial, { color: theme.onPrimary, fontSize: size * 0.42, lineHeight: size * 0.52 }]}>
        {(name.trim() || '?')[0].toUpperCase()}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
  initial: { fontFamily: fonts.serif, fontWeight: '600' },
});
