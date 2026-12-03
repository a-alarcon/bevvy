import { SymbolView } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/theme';

/** A round cup pin with a little tip, for Marker children. count adds a small badge (e.g. your visits). */
export function MapPin({ color, size = 34, count }: { color: string; size?: number; count?: number }) {
  const theme = useTheme();
  return (
    <View style={styles.pin}>
      <View style={[styles.head, { width: size, height: size, borderRadius: size / 2, backgroundColor: color, borderColor: theme.paper }]}>
        <SymbolView name={{ ios: 'cup.and.saucer.fill', android: 'local_cafe' }} size={size * 0.42} tintColor={theme.paper} />
      </View>
      <View style={[styles.tip, { backgroundColor: color }]} />
      {count !== undefined && count > 1 && (
        <View style={[styles.badge, { backgroundColor: theme.paper, borderColor: color }]}>
          <ThemedText style={[styles.count, { color: theme.text }]}>{count}</ThemedText>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Padding leaves room for the badge and shadow so the marker image isn't clipped.
  pin: { alignItems: 'center', padding: 6 },
  head: { borderWidth: 2.5, alignItems: 'center', justifyContent: 'center', boxShadow: '0 3px 8px rgba(58, 22, 18, 0.3)' },
  tip: { width: 10, height: 10, marginTop: -6, transform: [{ rotate: '45deg' }], borderRadius: 2 },
  badge: {
    position: 'absolute',
    top: 0,
    right: 0,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: { fontSize: 10, lineHeight: 12, fontWeight: '800' },
});
