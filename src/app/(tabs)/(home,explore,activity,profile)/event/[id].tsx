import { router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionChip } from '@/components/action-chip';
import { Avatar } from '@/components/avatar';
import { showSheet } from '@/components/dialogs';
import { BackHeader } from '@/components/back-header';
import { Pressable } from '@/components/pressable';
import { drinkColor, tileFill } from '@/components/sip-card';
import { DRINK_TYPES } from '@/components/sip-form';
import { MapPin, pinAnchor } from '@/components/map-pin';
import { Surface } from '@/components/surface';
import { socialsOf } from '@/components/socials-sheet';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { SkeletonPage } from '@/components/skeleton';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useProfile } from '@/hooks/use-profile';
import {
  addToGoogleCalendar,
  counts,
  EVENT_COLUMNS,
  hasStarted,
  isPast,
  KIND_LABEL,
  openDirections,
  shareCalendarFile,
  whenText,
  whereText,
  type BevvyEvent,
} from '@/lib/events';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

type Vendor = {
  host: boolean;
  note: string | null;
  place: {
    id: string;
    name: string | null;
    area: string | null;
    ig_handle: string | null;
    tiktok_handle: string | null;
    facebook_handle: string | null;
    website: string | null;
  };
};
type Person = { user_id: string; status: 'interested' | 'going'; profile: { username: string | null; display_name: string | null } | null };
type Status = 'interested' | 'going' | null;

/** Event page (design p.113–116): when and where, Interested / I'm going, about, who's joining and who's going. */
// shortcut: no separate "See all" page or Follow for organizers; everyone is listed here.
export default function EventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const scheme = useColorScheme();
  const { userId } = useProfile();
  const [event, setEvent] = useState<BevvyEvent | null>(null);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [following, setFollowing] = useState<Set<string>>(new Set());
  const [mine, setMine] = useState<Status>(null);
  const [error, setError] = useState<string | null>(null);
  const [organizer, setOrganizer] = useState<{ hosted: number; rating: number | null } | null>(null);
  const [allVendors, setAllVendors] = useState(false);
  const [barH, setBarH] = useState(56); // the floating Interested / I'm going bar, measured

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      supabase.from('events').select(EVENT_COLUMNS).eq('id', id).single(),
      supabase
        .from('event_vendors')
        .select('host, note, place:places(id, name, area, ig_handle, tiktok_handle, facebook_handle, website)')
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

  // Organizer card (design p.115): the host's events hosted and average rating.
  const hostId = vendors.find((v) => v.host)?.place.id;
  useEffect(() => {
    if (!hostId) return;
    let cancelled = false;
    Promise.all([
      supabase.from('event_vendors').select('event_id', { count: 'exact', head: true }).eq('place_id', hostId).eq('host', true),
      supabase.from('sips').select('taste').eq('place_id', hostId).limit(1000),
    ]).then(([h, r]) => {
      if (cancelled) return;
      const tastes = (r.data ?? []).map((x) => Number(x.taste));
      setOrganizer({ hosted: h.count ?? 0, rating: tastes.length ? tastes.reduce((a, b) => a + b, 0) / tastes.length : null });
    });
    return () => {
      cancelled = true;
    };
  }, [hostId]);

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
        {error ? <ThemedText style={styles.pad}>{error}</ThemedText> : <SkeletonPage style={styles.pad} />}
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
  const logAt = event.venue?.id ?? hostId;
  const host = vendors.find((v) => v.host)?.place;
  const socials = host ? socialsOf(host) : [];
  const tint = event.drink_type ? drinkColor(theme, event.drink_type) : theme.pink;
  const venueName = event.venue?.name ?? 'Google Maps spot';
  const spot = event.venue ?? event; // venue-less events (a mall pop-up) carry their own location
  const at = spot.lat !== null && spot.lng !== null ? { latitude: spot.lat, longitude: spot.lng } : null;
  const brands = vendors.filter((v) => !v.host);
  const shownVendors = allVendors ? vendors : vendors.slice(0, 5);
  // Which brand poured it, so the sip lands on that pop-up's page; the host or venue when it's not listed.
  const logSip = (placeId: string | undefined) =>
    router.navigate({ pathname: '/log', params: { eventId: event.id, ...(placeId ? { placeId } : {}) } });
  const pickVendor = () =>
    brands.length === 0
      ? logSip(logAt)
      : showSheet(
          [
            ...brands.map((v) => ({ label: v.place.name ?? 'Google Maps spot', onPress: () => logSip(v.place.id) })),
            { label: 'Not listed here', onPress: () => logSip(undefined) },
          ],
          'Who made your drink?',
        );
  const drinkLabel = DRINK_TYPES.find((d) => d.value === event.drink_type)?.label;
  // "Arlson, Jed and 40 others going": friends first, then anyone.
  const goingPeople = [...friends, ...rest].filter((p) => p.status === 'going');
  const othersGoing = c.going - Math.min(2, goingPeople.length);
  const goingText =
    goingPeople.length === 0
      ? `${c.going} going`
      : `${goingPeople
          .slice(0, 2)
          .map(nameOf)
          .join(
            goingPeople.length === 2 && othersGoing === 0 ? ' and ' : ', ',
          )}${othersGoing > 0 ? ` and ${othersGoing} ${othersGoing === 1 ? 'other' : 'others'}` : ''} going`;
  const stack = (list: Person[]) => (
    <View style={styles.stack}>
      {list.slice(0, 4).map((p, i) => (
        <View key={p.user_id} style={[styles.stacked, { marginLeft: i ? -10 : 0, borderColor: theme.bg }]}>
          <Avatar name={nameOf(p)} size={28} userId={p.user_id} />
        </View>
      ))}
      {list.length > 4 && (
        <View style={[styles.stacked, styles.more, { marginLeft: -10, borderColor: theme.bg, backgroundColor: theme.card }]}>
          <ThemedText style={styles.moreText}>+{list.length - 4}</ThemedText>
        </View>
      )}
    </View>
  );

  const personRow = (p: Person) => (
    <Pressable
      key={p.user_id}
      onPress={() => router.push({ pathname: '/user/[id]', params: { id: p.user_id } })}
      accessibilityRole="button"
      style={styles.row}>
      <Avatar name={nameOf(p)} size={40} userId={p.user_id} />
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
      {/* Room to scroll the last card clear of the floating bar, which sits above the tab bar (inside insets.bottom). */}
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + (past ? 24 : 12 + barH + 24) }]}>
        {/* Where it is, on a quiet map like the spot page (design p.113). */}
        {at && (
          <View style={styles.map} pointerEvents="none" accessible accessibilityLabel={`Map showing ${venueName}`}>
            <MapView
              style={StyleSheet.absoluteFill}
              initialCamera={{ center: at, altitude: 1500, zoom: 16, heading: 0, pitch: 0 }}
              mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
              userInterfaceStyle={scheme === 'dark' ? 'dark' : 'light'}
              showsPointsOfInterests={false}
              showsCompass={false}
              scrollEnabled={false}
              zoomEnabled={false}
              rotateEnabled={false}
              pitchEnabled={false}
              toolbarEnabled={false}>
              <Marker coordinate={at} {...pinAnchor(44)}>
                <MapPin color={tint} size={44} plain />
              </Marker>
            </MapView>
          </View>
        )}
        <View style={[styles.hero, tileFill(tint)]}>
          <View style={[styles.kindPill, { backgroundColor: theme.onDrink + '2E' }]}>
            <ThemedText style={[styles.kind, { color: theme.onDrink }]}>{KIND_LABEL[event.kind].toUpperCase()}</ThemedText>
          </View>
          <ThemedText style={[styles.title, { color: theme.onDrink }]}>{event.name}</ThemedText>
          <ThemedText style={[styles.heroText, { color: theme.onDrink }]}>🗓 {whenText(event)}</ThemedText>
          <ThemedText style={[styles.heroText, { color: theme.onDrink }]}>
            📍 {[whereText(event), event.venue && event.address].filter(Boolean).join(' · ')}
          </ThemedText>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {event.venue && (
            <ActionChip
              icon={{ ios: 'arrow.triangle.turn.up.right.diamond', android: 'directions' }}
              label="Directions"
              onPress={() => event.venue && openDirections(venueName, event.venue.lat, event.venue.lng)}
            />
          )}
          {!event.venue && event.address && (
            <ActionChip
              icon={{ ios: 'arrow.triangle.turn.up.right.diamond', android: 'directions' }}
              label="Directions"
              onPress={() => event.address && openDirections(event.address, null, null)}
            />
          )}
          {!past && (
            <ActionChip
              icon={{ ios: 'calendar.badge.plus', android: 'event' }}
              label="Add to calendar"
              onPress={() =>
                showSheet(
                  [
                    { label: 'Google Calendar', onPress: () => addToGoogleCalendar(event) },
                    {
                      label: Platform.OS === 'ios' ? 'Apple Calendar or another app' : 'Another calendar app',
                      onPress: () => shareCalendarFile(event).catch((e: Error) => setError(e.message)),
                    },
                  ],
                  'Add to calendar',
                )
              }
            />
          )}
          {event.venue && (
            <ActionChip
              icon={{ ios: 'cup.and.saucer', android: 'local_cafe' }}
              label={venueName}
              onPress={() => event.venue && router.push({ pathname: '/cafe/[id]', params: { id: event.venue.id } })}
            />
          )}
        </ScrollView>

        <View style={styles.goingRow}>
          {goingPeople.length > 0 && stack(goingPeople)}
          <ThemedText type="small" style={styles.flex}>
            {goingText} · {c.interested} interested
          </ThemedText>
        </View>

        {started && (
          <Pressable onPress={pickVendor} accessibilityRole="button" style={[styles.button, { backgroundColor: theme.primary }]}>
            <ThemedText style={{ fontWeight: '600', color: theme.onPrimary }}>＋ Log a sip here</ThemedText>
          </Pressable>
        )}
        {error && (
          <ThemedText type="small" style={{ color: theme.error, opacity: 1 }} accessibilityRole="alert">
            {error}
          </ThemedText>
        )}

        {event.poster_url && (
          <>
            <ThemedText style={styles.heading}>Official poster</ThemedText>
            <View>
              <Image
                source={{ uri: event.poster_url }}
                style={styles.poster}
                contentFit="cover"
                transition={150}
                accessibilityLabel={`Poster for ${event.name}`}
              />
              <View style={[styles.official, { backgroundColor: theme.drink.matcha }]}>
                <ThemedText style={[styles.hostText, { color: theme.paper }]}>✓ OFFICIAL</ThemedText>
              </View>
            </View>
          </>
        )}

        {(event.about || event.free || drinkLabel) && (
          <>
            <ThemedText style={styles.heading}>About</ThemedText>
            {event.about && <ThemedText>{event.about}</ThemedText>}
            <View style={styles.pills}>
              {[event.free && 'Free entry', drinkLabel, KIND_LABEL[event.kind]].filter(Boolean).map((t) => (
                <View key={t as string} style={[styles.pill, { backgroundColor: theme.card }]}>
                  <ThemedText type="small" style={{ opacity: 1 }}>
                    {t}
                  </ThemedText>
                </View>
              ))}
            </View>
          </>
        )}

        {vendors.length > 0 && (
          <>
            <ThemedText style={styles.heading}>Cafes and pop-ups joining</ThemedText>
            <View style={[styles.card, { backgroundColor: theme.card }]}>
              {shownVendors.map((v) => (
                <Pressable
                  key={v.place.id}
                  onPress={() => router.push({ pathname: '/cafe/[id]', params: { id: v.place.id } })}
                  accessibilityRole="button"
                  style={styles.row}>
                  <Avatar name={v.place.name ?? 'G'} size={40} />
                  <View style={styles.flex}>
                    <View style={styles.nameRow}>
                      <ThemedText style={{ fontWeight: '600', flexShrink: 1 }} numberOfLines={1}>
                        {v.place.name ?? 'Google Maps spot'}
                      </ThemedText>
                      {v.host && (
                        <View style={[styles.host, { backgroundColor: theme.primary }]}>
                          <ThemedText style={[styles.hostText, { color: theme.onPrimary }]}>HOST</ThemedText>
                        </View>
                      )}
                    </View>
                    <ThemedText type="small" numberOfLines={1}>
                      {[v.note, v.place.area?.split(',')[0], v.place.ig_handle && `@${v.place.ig_handle}`].filter(Boolean).join(' · ')}
                    </ThemedText>
                  </View>
                </Pressable>
              ))}
            </View>
            {vendors.length > 5 && (
              <Pressable onPress={() => setAllVendors((a) => !a)} accessibilityRole="button" hitSlop={8} style={{ alignSelf: 'center' }}>
                <ThemedText type="small" style={{ color: theme.star, opacity: 1, fontWeight: '600' }}>
                  {allVendors ? 'Show fewer' : `See all ${vendors.length}`}
                </ThemedText>
              </Pressable>
            )}
          </>
        )}

        {host && (
          <>
            <ThemedText style={styles.heading}>Organizer</ThemedText>
            <View style={[styles.organizer, { backgroundColor: theme.card }]}>
              <Pressable
                onPress={() => router.push({ pathname: '/cafe/[id]', params: { id: host.id } })}
                accessibilityRole="button"
                style={styles.row}>
                <Avatar name={host.name ?? 'G'} size={44} />
                <View style={styles.flex}>
                  <ThemedText style={{ fontWeight: '600' }} numberOfLines={1}>
                    {host.name ?? 'Google Maps spot'}
                  </ThemedText>
                  {organizer && (
                    <ThemedText type="small">
                      {organizer.hosted} {organizer.hosted === 1 ? 'event' : 'events'} hosted
                      {organizer.rating != null ? ` · ${organizer.rating.toFixed(1)} ★` : ''}
                    </ThemedText>
                  )}
                </View>
              </Pressable>
              {socials.length > 0 && (
                <View style={styles.socials}>
                  {socials.map((x) => (
                    <Pressable
                      key={x.label}
                      onPress={() => Linking.openURL(x.url)}
                      accessibilityRole="link"
                      accessibilityLabel={`${host.name ?? 'Organizer'} on ${x.label}`}
                      style={styles.social}>
                      <View style={[styles.socialIcon, { backgroundColor: theme.bg }]}>
                        <SymbolView name={x.icon as never} size={20} tintColor={theme.text} />
                      </View>
                      <ThemedText type="small">{x.label}</ThemedText>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          </>
        )}

        {others.length > 0 && (
          <>
            <View style={styles.goingRow}>
              <ThemedText style={[styles.heading, styles.flex]}>Who&apos;s going</ThemedText>
              {stack(others)}
            </View>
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
      {!past && (
        <Surface style={[styles.bar, { bottom: insets.bottom + 12 }]} onLayout={(e) => setBarH(e.nativeEvent.layout.height)}>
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
        </Surface>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { padding: 20 },
  container: { gap: 12, padding: 20, paddingTop: 4 },
  map: { height: 200, borderRadius: 24, overflow: 'hidden' },
  poster: { width: '100%', aspectRatio: 1, borderRadius: 24 },
  official: { position: 'absolute', top: 12, right: 12, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  organizer: { borderRadius: 20, padding: 14, gap: 12 },
  socials: { flexDirection: 'row', justifyContent: 'space-around' },
  social: { alignItems: 'center', gap: 4 },
  socialIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  hero: { borderRadius: 24, padding: 20, gap: 4 },
  kindPill: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, marginBottom: 4 },
  kind: { fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  title: { fontFamily: fonts.serif, fontSize: 28, lineHeight: 34, fontWeight: '700' },
  heroText: { opacity: 0.9 },
  chips: { gap: 8 },
  more: { minWidth: 32, height: 32, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  moreText: { fontSize: 11, lineHeight: 14, fontWeight: '700' },
  // Floating Interested / I'm going bar. Inner radius = 28 − 6 padding.
  bar: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', gap: 6, padding: 6, borderRadius: 28 },
  goingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stack: { flexDirection: 'row' },
  stacked: { borderWidth: 2, borderRadius: 16 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  host: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  hostText: { fontSize: 10, lineHeight: 13, fontWeight: '700', letterSpacing: 0.5 },
  button: { flex: 1, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  heading: { fontFamily: fonts.serif, fontSize: 20, fontWeight: '600', marginTop: 8 },
  pill: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14 },
  card: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 4 },
  label: { paddingTop: 10, fontWeight: '700', letterSpacing: 0.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
});
