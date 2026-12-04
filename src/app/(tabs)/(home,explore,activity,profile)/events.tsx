import { useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/back-header';
import { EventRow } from '@/components/event-row';
import { Pressable } from '@/components/pressable';
import { DRINK_TYPES } from '@/components/sip-form';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useProfile } from '@/hooks/use-profile';
import { EVENT_COLUMNS, loadUpcoming, type BevvyEvent } from '@/lib/events';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

/** Saturday 00:00 to Monday 00:00 of this week (or the weekend we're in). */
function thisWeekend(e: BevvyEvent) {
  const now = new Date();
  const toSat = now.getDay() === 0 ? -1 : 6 - now.getDay(); // on Sunday the weekend began yesterday
  const sat = new Date(now.getFullYear(), now.getMonth(), now.getDate() + toSat);
  const mon = new Date(sat.getFullYear(), sat.getMonth(), sat.getDate() + 2);
  return new Date(e.starts_at) < mon && new Date(e.ends_at) >= sat;
}

/** Events list (design p.110–112): upcoming with filters, then past events you went to. */
// shortcut: no Nearby filter (needs location, plan step 22) and no paging past 50 events.
export default function EventsScreen() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const { userId } = useProfile();
  const [events, setEvents] = useState<BevvyEvent[] | null>(null);
  const [past, setPast] = useState<BevvyEvent[]>([]);
  const [filter, setFilter] = useState('all');
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      Promise.all([
        loadUpcoming(),
        supabase
          .from('events')
          .select(EVENT_COLUMNS)
          .lt('ends_at', new Date().toISOString())
          .order('starts_at', { ascending: false })
          .limit(50),
      ]).then(([up, old]) => {
        if (cancelled) return;
        setEvents(up.events);
        setError(up.error ?? old.error?.message ?? null);
        const went = ((old.data as unknown as BevvyEvent[] | null) ?? []).filter((e) =>
          e.event_attendees.some((a) => a.user_id === userId && a.status === 'going'),
        );
        setPast(went);
      });
      return () => {
        cancelled = true;
      };
    }, [userId]),
  );

  const drinkFilters = DRINK_TYPES.filter((d) => events?.some((e) => e.drink_type === d.value));
  const filters = [
    { value: 'all', label: 'All' },
    { value: 'weekend', label: 'This weekend' },
    { value: 'free', label: 'Free' },
    ...drinkFilters,
  ];
  const shown = (events ?? []).filter((e) =>
    filter === 'all' ? true : filter === 'weekend' ? thisWeekend(e) : filter === 'free' ? e.free : e.drink_type === filter,
  );

  return (
    <ThemedView style={styles.flex}>
      <BackHeader title="Events" />
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 40 }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {filters.map((f) => {
            const on = filter === f.value;
            return (
              <Pressable
                key={f.value}
                onPress={() => setFilter(f.value)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={[styles.chip, { backgroundColor: on ? theme.primary : theme.card }]}>
                <ThemedText type="small" style={{ opacity: 1, color: on ? theme.onPrimary : theme.text }}>
                  {f.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </ScrollView>

        {error && (
          <ThemedText type="small" style={{ color: theme.error, opacity: 1 }} accessibilityRole="alert">
            {error}
          </ThemedText>
        )}

        {events && shown.length === 0 && (
          <View style={styles.empty}>
            <View style={[styles.emptyIcon, { backgroundColor: theme.text + '12' }]}>
              <SymbolView name={{ ios: 'calendar', android: 'calendar_today' }} size={26} tintColor={theme.text + 'AA'} />
            </View>
            <ThemedText style={styles.emptyTitle}>No events right now</ThemedText>
            <ThemedText type="small" style={styles.center}>
              Nothing matches this filter yet. Check back soon, or follow your favorite cafes to hear about pop-ups first.
            </ThemedText>
            {filter !== 'all' && (
              <Pressable
                onPress={() => setFilter('all')}
                accessibilityRole="button"
                style={[styles.chip, { backgroundColor: theme.primary, marginTop: 4 }]}>
                <ThemedText type="small" style={{ color: theme.onPrimary, opacity: 1, fontWeight: '600' }}>
                  Clear filter
                </ThemedText>
              </Pressable>
            )}
          </View>
        )}
        {shown.length > 0 && (
          <View style={[styles.card, { backgroundColor: theme.card }]}>
            {shown.map((e) => (
              <EventRow key={e.id} event={e} />
            ))}
          </View>
        )}

        {past.length > 0 && (
          <>
            <ThemedText style={styles.heading}>Past · you went</ThemedText>
            <View style={[styles.card, { backgroundColor: theme.card }]}>
              {past.map((e) => (
                <EventRow key={e.id} event={e} note="You went" />
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 12, padding: 20, paddingTop: 4 },
  chips: { gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18 },
  heading: { fontFamily: fonts.serif, fontSize: 20, fontWeight: '600', marginTop: 8 },
  card: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 4 },
  empty: { alignItems: 'center', gap: 8, paddingTop: 48, paddingHorizontal: 12 },
  emptyIcon: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  emptyTitle: { fontFamily: fonts.serif, fontSize: 24, lineHeight: 30, fontWeight: '700', textAlign: 'center' },
  center: { textAlign: 'center' },
});
