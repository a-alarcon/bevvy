import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { Pressable } from '@/components/pressable';
import { ThemedText } from '@/components/themed-text';
import { useTheme, type Theme } from '@/theme';

export type Spot = { id: string; name: string | null; area: string | null };

const PALETTE = (t: Theme) => [t.drink.ube, t.drink.matcha, t.drink.hojicha, t.drink.coffee, t.pink, t.drink.milkTea];

/** A colored tile for a cafe, cycling the drink colors by position. Opens the cafe page. corner sits top-right (e.g. a heart). */
export function SpotTile({
  spot,
  index,
  style,
  badge,
  corner,
}: {
  spot: Spot;
  index: number;
  style?: ViewStyle;
  badge?: string;
  corner?: ReactNode;
}) {
  const theme = useTheme();
  const colors = PALETTE(theme);
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/cafe/[id]', params: { id: spot.id } })}
      accessibilityRole="button"
      accessibilityLabel={[spot.name, spot.area, badge].filter(Boolean).join(', ')}
      style={style}>
      <View style={[styles.swatch, { backgroundColor: colors[index % colors.length] }]}>
        {badge && (
          <View style={[styles.badge, { backgroundColor: theme.card + 'EE' }]}>
            <ThemedText type="small" style={styles.badgeText}>
              {badge}
            </ThemedText>
          </View>
        )}
        {corner && <View style={styles.corner}>{corner}</View>}
      </View>
      <ThemedText style={styles.name} numberOfLines={1}>
        {spot.name}
      </ThemedText>
      {spot.area && (
        <ThemedText type="small" numberOfLines={1}>
          {spot.area}
        </ThemedText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  swatch: { aspectRatio: 1, borderRadius: 18, padding: 8 },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  badgeText: { opacity: 1, fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  name: { fontWeight: '600', marginTop: 6 },
  corner: { position: 'absolute', top: 8, right: 8 },
});
