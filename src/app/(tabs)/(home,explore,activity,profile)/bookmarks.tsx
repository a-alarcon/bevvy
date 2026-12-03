import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/pressable';
import { BackHeader } from '@/components/back-header';
import { EventRow } from '@/components/event-row';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useProfile } from '@/hooks/use-profile';
import { EVENT_COLUMNS, isPast, type BevvyEvent } from '@/lib/events';
import { spotColor } from '@/lib/lists';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme';

type Spot = { id: string; name: string | null; area: string | null };

/** Your bookmarks (design p.75): spots you want to try, and events you're interested in or going to. Only you see them. */
// shortcut: no distances.
export default function BookmarksScreen() {
  const theme = useTheme();
  const { userId } = useProfile();
  const [spots, setSpots] = useState<Spot[] | null>(null);
  const [events, setEvents] = useState<{ status: string; event: BevvyEvent }[] | null>(null);
  const [tab, setTab] = useState<'spots' | 'events'>('spots');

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
          if (!cancelled) setSpots(((data ?? []) as unknown as { place: Spot | null }[]).flatMap((b) => (b.place ? [b.place] : [])));
        });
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
      <ScrollView contentContainerStyle={styles.container}>
        <View style={[styles.toggle, { backgroundColor: theme.card }]} accessibilityRole="tablist">
          {(['spots', 'events'] as const).map((t) => (
            <Pressable
              key={t}
              onPress={() => setTab(t)}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === t }}
              style={[styles.segment, tab === t && { backgroundColor: theme.paper }]}>
              <ThemedText type="small" style={{ opacity: 1, fontWeight: tab === t ? '600' : '400' }}>
                {t === 'spots' ? 'Want to try' : 'Events'}
              </ThemedText>
            </Pressable>
          ))}
        </View>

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

        {tab === 'spots' && spots?.length === 0 && <ThemedText type="small">Nothing saved yet. Tap Save on a cafe page to add it here.</ThemedText>}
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
  container: { gap: 12, padding: 20, paddingTop: 4, paddingBottom: 60 },
  toggle: { flexDirection: 'row', padding: 4, borderRadius: 999 },
  segment: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 999 },
  card: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  square: { width: 48, height: 48, borderRadius: 12 },
});
