import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/pressable';
import { drinkColor, tileFill } from '@/components/sip-card';
import { ThemedText } from '@/components/themed-text';
import { counts, KIND_LABEL, whenText, whereText, type BevvyEvent } from '@/lib/events';
import { fonts, useTheme } from '@/theme';

/** One event: a gradient tile with its date and name, then kind, name, place, time and how many are going (design p.110).
 * dateOnly keeps just the date on the tile (Explore's Happening soon).
 */
export function EventRow({ event, note, dateOnly }: { event: BevvyEvent; note?: string; dateOnly?: boolean }) {
  const theme = useTheme();
  const start = new Date(event.starts_at);
  const c = counts(event);
  const tile = event.drink_type ? drinkColor(theme, event.drink_type) : theme.pink;

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/event/[id]', params: { id: event.id } })}
      accessibilityRole="button"
      style={styles.row}>
      {dateOnly ? (
        <View style={[styles.tile, styles.dateTile, tileFill(tile)]} accessible={false}>
          <ThemedText style={[styles.month, { color: theme.onDrink }]}>
            {start.toLocaleDateString(undefined, { month: 'short' }).toUpperCase()}
          </ThemedText>
          <ThemedText style={[styles.day, { color: theme.onDrink }]}>{start.getDate()}</ThemedText>
        </View>
      ) : (
        <View style={[styles.tile, tileFill(tile)]} accessible={false}>
          <View style={[styles.date, { backgroundColor: theme.onDrink + '33' }]}>
            <ThemedText style={[styles.dateText, { color: theme.onDrink }]}>
              {start.toLocaleDateString(undefined, { month: 'short' }).toUpperCase()} {start.getDate()}
            </ThemedText>
          </View>
          <ThemedText style={[styles.tileName, { color: theme.onDrink }]} numberOfLines={2}>
            {event.name}
          </ThemedText>
        </View>
      )}
      <View style={styles.flex}>
        <ThemedText type="small" style={{ fontWeight: '700', letterSpacing: 0.5 }}>
          {KIND_LABEL[event.kind].toUpperCase()}
        </ThemedText>
        <ThemedText style={{ fontWeight: '600' }} numberOfLines={1}>
          {event.name}
        </ThemedText>
        <ThemedText type="small" numberOfLines={1}>
          {whereText(event)}
        </ThemedText>
        <ThemedText type="small" numberOfLines={1}>
          {note ?? `${whenText(event)}${c.going || c.interested ? ` · ${c.going} going · ${c.interested} interested` : ''}`}
        </ThemedText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  tile: { width: 84, height: 84, borderRadius: 16, padding: 8, justifyContent: 'space-between', overflow: 'hidden' },
  date: { alignSelf: 'flex-start', paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6 },
  dateText: { fontSize: 10, lineHeight: 14, fontWeight: '700', letterSpacing: 0.5 },
  dateTile: { alignItems: 'center', justifyContent: 'center' },
  month: { fontSize: 13, lineHeight: 16, fontWeight: '700', letterSpacing: 0.5 },
  day: { fontSize: 30, lineHeight: 34, fontWeight: '700' },
  tileName: { fontFamily: fonts.serif, fontSize: 13, lineHeight: 16, fontWeight: '700' },
});
