import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { PassportStamp } from '@/components/passport-stamp';
import { Pressable } from '@/components/pressable';
import { ThemedText } from '@/components/themed-text';
import { KIND_LABEL } from '@/lib/events';
import type { Stamp, Sticker } from '@/lib/visits';
import { useTheme } from '@/theme';

export type PassportItem = { stamp: Stamp; sticker?: never } | { sticker: Sticker; stamp?: never };
export const PAGE_SIZE = 9;

/** All stamps and stickers in the order they were earned. */
const firstOf = (item: PassportItem) => (item.stamp ? item.stamp.first : item.sticker.first);
export const passportItems = (stamps: Stamp[], stickers: Sticker[]): PassportItem[] =>
  [...stamps.map((stamp): PassportItem => ({ stamp })), ...stickers.map((sticker): PassportItem => ({ sticker }))].sort((a, b) =>
    firstOf(a).localeCompare(firstOf(b)),
  );

/** One passport page: up to 9 stamps or stickers in a 3x3 grid, empty slots read "Next visit" (design p.66, p.70). */
export function StampGrid({ items, width, offset = 0 }: { items: PassportItem[]; width: number; offset?: number }) {
  const theme = useTheme();
  const gap = 10;
  const cell = Math.floor((width - gap * 2) / 3);
  const size = cell - 6;

  return (
    <View style={[styles.grid, { width, gap }]}>
      {Array.from({ length: PAGE_SIZE }, (_, i) => {
        const item = items[i];
        if (!item)
          return (
            <View key={`empty-${i}`} style={[styles.empty, { width: cell, height: cell, borderColor: theme.text + '22' }]}>
              <ThemedText type="small" style={styles.emptyText}>
                Next{'\n'}visit
              </ThemedText>
            </View>
          );
        const n = offset + i;
        return item.stamp ? (
          <Pressable
            key={item.stamp.place.id}
            onPress={() => router.push({ pathname: '/cafe/[id]', params: { id: item.stamp.place.id } })}
            accessibilityRole="button"
            style={[styles.cell, { width: cell, height: cell }]}>
            <PassportStamp name={item.stamp.place.name} area={item.stamp.place.area} day={item.stamp.first} index={n} size={size} />
          </Pressable>
        ) : (
          <Pressable
            key={item.sticker.event.id}
            onPress={() => router.push({ pathname: '/event/[id]', params: { id: item.sticker.event.id } })}
            accessibilityRole="button"
            style={[styles.cell, { width: cell, height: cell }]}>
            <PassportStamp
              name={item.sticker.event.name}
              area={KIND_LABEL[item.sticker.event.kind]}
              day={item.sticker.first}
              index={n}
              size={size}
              sticker
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { alignItems: 'center', justifyContent: 'center' },
  empty: { borderWidth: 1.5, borderStyle: 'dashed', borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  emptyText: { textAlign: 'center', opacity: 0.4 },
});
