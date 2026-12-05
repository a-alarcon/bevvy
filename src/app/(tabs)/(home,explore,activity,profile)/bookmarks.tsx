import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable } from '@/components/pressable';
import { BackHeader } from '@/components/back-header';
import { EventRow } from '@/components/event-row';
import { drinkColor } from '@/components/sip-card';
import { Segmented } from '@/components/segmented';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { SkeletonRows } from '@/components/skeleton';
import { useProfile } from '@/hooks/use-profile';
import { EVENT_COLUMNS, isPast, type BevvyEvent } from '@/lib/events';
import { spotColor } from '@/lib/lists';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme';

type Spot = { id: string; name: string | null; area: string | null };
type Drink = { drink_name: string; drink_type: string | null };

/** Your bookmarks (design p.75): spots you want to try, saved drinks, and events you're interested in or going to. Only you see them. */
// shortcut: no distances.
export default function BookmarksScreen() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const { userId } = useProfile();
  const [spots, setSpots] = useState<Spot[] | null>(null);
  const [events, setEvents] = useState<{ status: string; event: BevvyEvent }[] | null>(null);
  const [drinks, setDrinks] = useState<Drink[] | null>(null);
  const [tab, setTab] = useState<'spots' | 'drinks' | 'events'>('spots');

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      supabase
        .from('bookmarks')
        .select('place:places(id, name, area)')
        .eq('user_id', userId ?? '')
        .order('created_at', { ascending: false })
        .limit(500)
        .then(({ data }) => {
          if (!cancelled)
            setSpots(
              ((data ?? []) as unknown as { place: Spot | null }[]).flatMap((b) =>
                b.place ? [{ ...b.place, name: b.place.name ?? 'Google Maps spot' }] : [],
              ),
            );
        });
      supabase
        .from('drink_bookmarks')
        .select('drink_name, drink_type')
        .eq('user_id', userId ?? '')
        .order('created_at', { ascending: false })
        .limit(500)
        .then(({ data }) => !cancelled && setDrinks(data ?? []));
      supabase
        .from('event_attendees')
        .select(`status, event:events(${EVENT_COLUMNS})`)
        .eq('user_id', userId ?? '')
        .then(({ data }) => {
          if (cancelled) return;
          const rows = ((data ?? []) as unknown as { status: string; event: BevvyEvent | null }[]).flatMap((r) =>
            r.event && !isPast(r.event) ? [{ status: r.status, event: r.event }] : [],
          );
          setEvents(rows.sort((a, b) => a.event.starts_at.localeCompare(b.event.starts_at)));
        });
      return () => {
        cancelled = true;
      };
    }, [userId]),
  );

  async function removeDrink(name: string) {
    const before = drinks;
    setDrinks((d) => d?.filter((x) => x.drink_name !== name) ?? null);
    const { error } = await supabase
      .from('drink_bookmarks')
      .delete()
      .eq('user_id', userId ?? '')
      .eq('drink_name', name);
    if (error) setDrinks(before);
  }

  async function remove(id: string) {
    const before = spots;
    setSpots((prev) => prev?.filter((s) => s.id !== id) ?? null);
    const { error } = await supabase
      .from('bookmarks')
      .delete()
      .eq('user_id', userId ?? '')
      .eq('place_id', id);
    if (error) setSpots(before);
  }

  return (
    <ThemedView style={styles.flex}>
      <BackHeader title="Bookmarks" />
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 40 }]}>
        <Segmented
          options={[
            { value: 'spots', label: 'Spots' },
            { value: 'drinks', label: 'Drinks' },
            { value: 'events', label: 'Events' },
          ]}
          value={tab}
          onChange={(v) => v && setTab(v)}
        />

        {(tab === 'spots' ? spots : tab === 'drinks' ? drinks : events) === null && <SkeletonRows />}
        {tab === 'events' && events?.length === 0 && (
          <ThemedText type="small">No events yet. Tap Interested or I&apos;m going on an event to keep it here.</ThemedText>
        )}
        {tab === 'events' && !!events?.length && (
          <View style={[styles.card, { backgroundColor: theme.card }]}>
            {events.map((r) => (
              <EventRow key={r.event.id} event={r.event} note={r.status === 'going' ? "You're going" : 'Interested'} />
            ))}
          </View>
        )}

        {tab === 'drinks' && drinks?.length === 0 && (
          <ThemedText type="small">No saved drinks yet. Tap the bookmark on a drink page to keep it here.</ThemedText>
        )}
        {tab === 'drinks' && !!drinks?.length && (
          <View style={[styles.card, { backgroundColor: theme.card }]}>
            {drinks.map((d, i) => (
              <Pressable
                key={d.drink_name}
                onPress={() => router.push({ pathname: '/drink/[name]', params: { name: d.drink_name } })}
                accessibilityRole="button"
                style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.text + '22' }]}>
                <View style={[styles.square, { backgroundColor: d.drink_type ? drinkColor(theme, d.drink_type) : theme.pink }]} />
                <ThemedText style={[styles.flex, { fontWeight: '600' }]} numberOfLines={1}>
                  {d.drink_name}
                </ThemedText>
                <Pressable
                  onPress={() => removeDrink(d.drink_name)}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${d.drink_name}`}
                  hitSlop={10}>
                  <ThemedText style={{ color: theme.star, fontSize: 20 }}>★</ThemedText>
                </Pressable>
              </Pressable>
            ))}
          </View>
        )}

        {tab === 'spots' && spots?.length === 0 && (
          <ThemedText type="small">Nothing saved yet. Tap Save on a cafe page to add it here.</ThemedText>
        )}
        {tab === 'spots' && !!spots?.length && (
          <View style={[styles.card, { backgroundColor: theme.card }]}>
            {spots.map((s, i) => (
              <Pressable
                key={s.id}
                onPress={() => router.push({ pathname: '/cafe/[id]', params: { id: s.id } })}
                accessibilityRole="button"
                style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.text + '22' }]}>
                <View style={[styles.square, { backgroundColor: spotColor(theme, s.id) }]} />
                <View style={styles.flex}>
                  <ThemedText style={{ fontWeight: '600' }} numberOfLines={1}>
                    {s.name}
                  </ThemedText>
                  {s.area && (
                    <ThemedText type="small" numberOfLines={1}>
                      {s.area}
                    </ThemedText>
                  )}
                </View>
                <Pressable onPress={() => remove(s.id)} accessibilityRole="button" accessibilityLabel={`Remove ${s.name}`} hitSlop={10}>
                  <ThemedText style={{ color: theme.star, fontSize: 20 }}>★</ThemedText>
                </Pressable>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 12, padding: 20, paddingTop: 4 },
  card: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  square: { width: 48, height: 48, borderRadius: 12 },
});
