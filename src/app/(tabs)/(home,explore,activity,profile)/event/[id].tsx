import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ActionChip } from '@/components/action-chip';
import { Avatar } from '@/components/avatar';
import { BackHeader } from '@/components/back-header';
import { Pressable } from '@/components/pressable';
import { drinkColor } from '@/components/sip-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useProfile } from '@/hooks/use-profile';
import { counts, EVENT_COLUMNS, hasStarted, isPast, KIND_LABEL, openDirections, whenText, whereText, type BevvyEvent } from '@/lib/events';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

type Vendor = { host: boolean; note: string | null; place: { id: string; name: string; area: string | null; ig_handle: string | null } };
type Person = { user_id: string; status: 'interested' | 'going'; profile: { username: string | null; display_name: string | null } | null };
type Status = 'interested' | 'going' | null;

/** Event page (design p.113–116): when and where, Interested / I'm going, about, who's joining and who's going. */
// shortcut: no poster image, Add to calendar, organizer socials or a separate "See all" page; everyone is listed here.
export default function EventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { userId } = useProfile();
  const [event, setEvent] = useState<BevvyEvent | null>(null);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [following, setFollowing] = useState<Set<string>>(new Set());
  const [mine, setMine] = useState<Status>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      supabase.from('events').select(EVENT_COLUMNS).eq('id', id).single(),
      supabase
        .from('event_vendors')
        .select('host, note, place:places(id, name, area, ig_handle)')
        .eq('event_id', id)
        .order('host', { ascending: false }),
      supabase
        .from('event_attendees')
        .select('user_id, status, profile:profiles(username, display_name)')
        .eq('event_id', id)
        .order('created_at')
        .limit(500),
      supabase
        .from('follows')
        .select('followee_id')
        .eq('follower_id', userId ?? ''),
    ]).then(([e, v, a, f]) => {
      if (cancelled) return;
      setEvent(e.data as unknown as BevvyEvent | null);
      setError(e.error?.message ?? null);
      setVendors(((v.data ?? []) as unknown as Vendor[]).filter((x) => x.place));
      const list = (a.data ?? []) as unknown as Person[];
      setPeople(list);
      setMine(list.find((p) => p.user_id === userId)?.status ?? null);
      setFollowing(new Set((f.data ?? []).map((r) => r.followee_id)));
    });
    return () => {
      cancelled = true;
    };
  }, [id, userId]);

  /** Tap the chosen one again to clear it. Shows the change at once and undoes it if saving fails. */
  async function mark(next: 'interested' | 'going') {
    if (!userId) return;
    const before = mine;
    const status = mine === next ? null : next;
    setMine(status);
    setError(null);
    const { error } = status
      ? await supabase.from('event_attendees').upsert({ event_id: id, user_id: userId, status })
      : await supabase.from('event_attendees').delete().eq('event_id', id).eq('user_id', userId);
    if (error) {
      setMine(before);
      setError(error.message);
    }
  }

  if (!event) {
    return (
      <ThemedView style={styles.flex}>
        <BackHeader title="" />
        {error && <ThemedText style={styles.pad}>{error}</ThemedText>}
      </ThemedView>
    );
  }

  // Counts include your own change before the page reloads.
  const others = people.filter((p) => p.user_id !== userId);
  const c = counts({ ...event, event_attendees: [...others, ...(mine ? [{ user_id: userId ?? '', status: mine }] : [])] });
  const friends = others.filter((p) => following.has(p.user_id));
  const rest = others.filter((p) => !following.has(p.user_id));
  const nameOf = (p: Person) => p.profile?.display_name || p.profile?.username || 'Someone';
  const past = isPast(event);
  const started = hasStarted(event);
  // Log at the venue, or at the host when it has no fixed venue (a pop-up market).
  const logAt = event.venue?.id ?? vendors.find((v) => v.host)?.place.id;
  const tint = event.drink_type ? drinkColor(theme, event.drink_type) : theme.pink;

  const personRow = (p: Person) => (
    <Pressable
      key={p.user_id}
      onPress={() => router.push({ pathname: '/user/[id]', params: { id: p.user_id } })}
      accessibilityRole="button"
      style={styles.row}>
      <Avatar name={nameOf(p)} size={40} />
      <View style={styles.flex}>
        <ThemedText style={{ fontWeight: '600' }} numberOfLines={1}>
          {nameOf(p)}
        </ThemedText>
        <ThemedText type="small">
          {p.profile?.username ? `@${p.profile.username} · ` : ''}
          {p.status}
        </ThemedText>
      </View>
    </Pressable>
  );

  return (
    <ThemedView style={styles.flex}>
      <BackHeader title="" />
      <ScrollView contentContainerStyle={styles.container}>
        <View style={[styles.hero, { backgroundColor: tint }]}>
          <ThemedText style={[styles.kind, { color: theme.onDrink }]}>{KIND_LABEL[event.kind].toUpperCase()}</ThemedText>
          <ThemedText style={[styles.title, { color: theme.onDrink }]}>{event.name}</ThemedText>
          <ThemedText style={[styles.heroText, { color: theme.onDrink }]}>{whenText(event)}</ThemedText>
          <ThemedText style={[styles.heroText, { color: theme.onDrink }]}>
            {[whereText(event), event.venue && event.address].filter(Boolean).join(' · ')}
          </ThemedText>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {event.venue && (
            <ActionChip
              icon={{ ios: 'arrow.triangle.turn.up.right.diamond', android: 'directions' }}
              label="Directions"
              onPress={() => event.venue && openDirections(event.venue.name, event.venue.lat, event.venue.lng)}
            />
          )}
          {!event.venue && event.address && (
            <ActionChip
              icon={{ ios: 'arrow.triangle.turn.up.right.diamond', android: 'directions' }}
              label="Directions"
              onPress={() => event.address && openDirections(event.address, null, null)}
            />
          )}
          {event.venue && (
            <ActionChip
              icon={{ ios: 'cup.and.saucer', android: 'local_cafe' }}
              label={event.venue.name}
              onPress={() => event.venue && router.push({ pathname: '/cafe/[id]', params: { id: event.venue.id } })}
            />
          )}
        </ScrollView>

        <ThemedText type="small">
          {friends.length > 0 &&
            `${friends.slice(0, 2).map(nameOf).join(', ')}${friends.length > 2 ? ` and ${friends.length - 2} more` : ''} · `}
          {c.going} going · {c.interested} interested
        </ThemedText>

        {!past && (
          <View style={styles.buttons}>
            {(['interested', 'going'] as const).map((s) => {
              const on = mine === s;
              return (
                <Pressable
                  key={s}
                  onPress={() => mark(s)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  style={[styles.button, { backgroundColor: on ? theme.primary : theme.card }]}>
                  <ThemedText style={{ fontWeight: '600', color: on ? theme.onPrimary : theme.text }}>
                    {on ? '✓ ' : ''}
                    {s === 'going' ? "I'm going" : 'Interested'}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        )}
        {started && (
          <Pressable
            onPress={() => router.navigate({ pathname: '/log', params: { eventId: event.id, ...(logAt ? { placeId: logAt } : {}) } })}
            accessibilityRole="button"
            style={[styles.button, { backgroundColor: theme.primary }]}>
            <ThemedText style={{ fontWeight: '600', color: theme.onPrimary }}>＋ Log a sip here</ThemedText>
          </Pressable>
        )}
        {error && (
          <ThemedText type="small" style={{ color: theme.error, opacity: 1 }} accessibilityRole="alert">
            {error}
          </ThemedText>
        )}

        {(event.about || event.free) && (
          <>
            <ThemedText style={styles.heading}>About</ThemedText>
            {event.about && <ThemedText>{event.about}</ThemedText>}
            {event.free && (
              <View style={[styles.pill, { backgroundColor: theme.card }]}>
                <ThemedText type="small" style={{ opacity: 1 }}>
                  Free entry
                </ThemedText>
              </View>
            )}
          </>
        )}

        {vendors.length > 0 && (
          <>
            <ThemedText style={styles.heading}>Cafes and pop-ups joining</ThemedText>
            <View style={[styles.card, { backgroundColor: theme.card }]}>
              {vendors.map((v) => (
                <Pressable
                  key={v.place.id}
                  onPress={() => router.push({ pathname: '/cafe/[id]', params: { id: v.place.id } })}
                  accessibilityRole="button"
                  style={styles.row}>
                  <Avatar name={v.place.name} size={40} />
                  <View style={styles.flex}>
                    <ThemedText style={{ fontWeight: '600' }} numberOfLines={1}>
                      {v.place.name}
                      {v.host ? '  · Host' : ''}
                    </ThemedText>
                    <ThemedText type="small" numberOfLines={1}>
                      {[v.note, v.place.area?.split(',')[0], v.place.ig_handle && `@${v.place.ig_handle}`].filter(Boolean).join(' · ')}
                    </ThemedText>
                  </View>
                </Pressable>
              ))}
            </View>
          </>
        )}

        {others.length > 0 && (
          <>
            <ThemedText style={styles.heading}>Who&apos;s going</ThemedText>
            {friends.length > 0 && (
              <View style={[styles.card, { backgroundColor: theme.card }]}>
                <ThemedText type="small" style={styles.label}>
                  FRIENDS · {friends.length}
                </ThemedText>
                {friends.map(personRow)}
              </View>
            )}
            {rest.length > 0 && (
              <View style={[styles.card, { backgroundColor: theme.card }]}>
                <ThemedText type="small" style={styles.label}>
                  PUBLIC · {rest.length}
                </ThemedText>
                {rest.map(personRow)}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { padding: 20 },
  container: { gap: 12, padding: 20, paddingTop: 4, paddingBottom: 60 },
  hero: { borderRadius: 24, padding: 20, gap: 4 },
  kind: { fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  title: { fontFamily: fonts.serif, fontSize: 28, lineHeight: 34, fontWeight: '700' },
  heroText: { opacity: 0.9 },
  chips: { gap: 8 },
  buttons: { flexDirection: 'row', gap: 10 },
  button: { flex: 1, minHeight: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  heading: { fontFamily: fonts.serif, fontSize: 20, fontWeight: '600', marginTop: 8 },
  pill: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14 },
  card: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 4 },
  label: { paddingTop: 10, fontWeight: '700', letterSpacing: 0.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
});
