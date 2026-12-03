import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import MapView, { Marker } from 'react-native-maps';
import Animated, { Extrapolation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable } from '@/components/pressable';
import { ActionChip } from '@/components/action-chip';
import { EventRow } from '@/components/event-row';
import { ReviewCard } from '@/components/review-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useProfile } from '@/hooks/use-profile';
import { photoUrl } from '@/lib/photos';
import { byRelevance, loadMine, loadReviews, menuFrom, summaryOf, tagsFrom, type Review } from '@/lib/reviews';
import { EVENT_COLUMNS, isPast, whenText, type BevvyEvent } from '@/lib/events';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

type Cafe = {
  id: string;
  name: string | null;
  area: string | null;
  lat: number | null;
  lng: number | null;
  osm_id: string | null;
  kind: 'venue' | 'vendor';
};

// shortcut: no hours, phone or branches yet: the schema has none of them. Menu "Add" just logs a sip here.
export default function CafeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const scheme = useColorScheme();
  const [cafe, setCafe] = useState<Cafe | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [loads, setLoads] = useState(0);
  const [photos, setPhotos] = useState<{ path: string; sip_id: string }[]>([]);
  const [events, setEvents] = useState<BevvyEvent[]>([]);
  const [error, setError] = useState<string | null>(null);
  const { userId } = useProfile();
  const [favorite, setFavorite] = useState(false);
  const [favBusy, setFavBusy] = useState(false);
  const [bookmark, setBookmark] = useState(false);
  const [markBusy, setMarkBusy] = useState(false);

  // Reload on focus so likes and new sips show after you come back.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        const [c, r, p, f, b] = await Promise.all([
          supabase.from('places').select('id, name, area, lat, lng, osm_id, kind').eq('id', id).single(),
          loadReviews(id),
          // Latest photos from sips here that you're allowed to see.
          supabase
            .from('sip_photos')
            .select('path, sip_id, sip:sips!inner(place_id)')
            .eq('sip.place_id', id)
            .order('created_at', { ascending: false })
            .limit(12),
          supabase
            .from('favorites')
            .select('place_id')
            .eq('place_id', id)
            .eq('user_id', userId ?? '')
            .maybeSingle(),
          supabase
            .from('bookmarks')
            .select('place_id')
            .eq('place_id', id)
            .eq('user_id', userId ?? '')
            .maybeSingle(),
        ]);
        const mine = await loadMine(userId, id);
        if (cancelled) return;
        setError(c.error?.message ?? r.error ?? null);
        setCafe(c.data);
        setReviews(r.reviews);
        setLiked(mine.liked);
        setLoads((n) => n + 1);
        setPhotos(p.data ?? []);
        setFavorite(!!f.data);
        setBookmark(!!b.data);
      })();
      return () => {
        cancelled = true;
      };
    }, [id, userId]),
  );

  // Events held here, or that this cafe or pop-up takes part in: upcoming soonest first, then past ones.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: joins } = await supabase.from('event_vendors').select('event_id').eq('place_id', id);
      const ids = (joins ?? []).map((j) => j.event_id);
      const { data } = await supabase
        .from('events')
        .select(EVENT_COLUMNS)
        .or(ids.length ? `venue_id.eq.${id},id.in.(${ids.join(',')})` : `venue_id.eq.${id}`)
        .order('starts_at', { ascending: false })
        .limit(20);
      const all = (data as unknown as BevvyEvent[] | null) ?? [];
      if (!cancelled) setEvents([...all.filter((e) => !isPast(e)).reverse(), ...all.filter(isPast)]);
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  // Pop-ups have no fixed place, so their page lists every appearance; cafes list upcoming events only.
  const vendor = cafe?.kind === 'vendor';
  const shownEvents = vendor ? events : events.filter((e) => !isPast(e));
  const count = reviews.length;
  const rating = summaryOf(reviews).taste;
  const tags = tagsFrom(reviews).slice(0, 5);
  const menu = menuFrom(reviews).slice(0, 8);
  // The carousel: the most relevant review first, then the newest others.
  const top = [...reviews].sort(byRelevance)[0];
  const carousel = top ? [top, ...reviews.filter((r) => r.id !== top.id).slice(0, 4)] : [];

  // Want to try: flips at once and flips back if the database says no.
  async function toggleBookmark() {
    if (!userId) return;
    const next = !bookmark;
    setMarkBusy(true);
    setBookmark(next);
    const { error } = next
      ? await supabase.from('bookmarks').insert({ place_id: id })
      : await supabase.from('bookmarks').delete().eq('user_id', userId).eq('place_id', id);
    if (error && error.code !== '23505') setBookmark(!next);
    setMarkBusy(false);
  }

  // Flips at once and flips back if the database says no.
  async function toggleFavorite() {
    if (!userId) return;
    const next = !favorite;
    setFavBusy(true);
    setFavorite(next);
    const { error } = next
      ? await supabase.from('favorites').insert({ user_id: userId, place_id: id })
      : await supabase.from('favorites').delete().eq('user_id', userId).eq('place_id', id);
    if (error && error.code !== '23505') setFavorite(!next);
    setFavBusy(false);
  }

  function directions() {
    if (!cafe) return;
    const label = encodeURIComponent([cafe.name, cafe.area].filter(Boolean).join(', '));
    const at = cafe.lat !== null && cafe.lng !== null ? `${cafe.lat},${cafe.lng}` : null;
    const url = Platform.select({
      ios: `https://maps.apple.com/?q=${label}${at ? `&ll=${at}` : ''}`,
      default: `https://www.google.com/maps/search/?api=1&query=${at ?? label}`,
    });
    Linking.openURL(url);
  }

  const at = cafe && cafe.lat !== null && cafe.lng !== null ? { latitude: cafe.lat, longitude: cafe.lng } : null;
  const mapHeight = insets.top + 250;
  // Pulling the page down past the top stretches the map instead of showing its bottom edge.
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  const stretch = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(scrollY.value, [-mapHeight, 0], [2, 1], Extrapolation.CLAMP) }],
  }));

  return (
    <ThemedView style={styles.flex}>
      {/* The spot on a quiet map, pinned behind the page: the page scrolls up over it (design p.96). */}
      {at && (
        <Animated.View
          pointerEvents="none"
          style={[styles.map, { height: mapHeight, transformOrigin: 'top' }, stretch]}
          accessible
          accessibilityLabel={`Map showing ${cafe?.name}`}>
          <MapView
            style={StyleSheet.absoluteFill}
            // Street level (altitude on iOS, zoom on Android), centered a little south so the pin sits above the fade.
            initialCamera={{
              center: { latitude: at.latitude - 0.0006, longitude: at.longitude },
              altitude: 1500,
              zoom: 16,
              heading: 0,
              pitch: 0,
            }}
            mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
            userInterfaceStyle={scheme === 'dark' ? 'dark' : 'light'}
            showsPointsOfInterests={false}
            showsCompass={false}
            scrollEnabled={false}
            zoomEnabled={false}
            rotateEnabled={false}
            pitchEnabled={false}
            toolbarEnabled={false}>
            <Marker coordinate={at} anchor={{ x: 0.5, y: 1 }}>
              <View style={styles.pin}>
                <View style={[styles.pinHead, { backgroundColor: theme.drink.ube, borderColor: theme.paper }]}>
                  <SymbolView name={{ ios: 'cup.and.saucer.fill', android: 'local_cafe' }} size={18} tintColor={theme.paper} />
                </View>
                <View style={[styles.pinTip, { backgroundColor: theme.drink.ube }]} />
              </View>
            </Marker>
          </MapView>
        </Animated.View>
      )}

      <Animated.ScrollView contentContainerStyle={styles.grow} onScroll={onScroll} scrollEventThrottle={16}>
        {/* See-through top so the map shows, then a fade into the solid page that slides up over it. */}
        {at && <View style={{ height: mapHeight - 110 }} />}
        {at && <View style={{ height: 80, experimental_backgroundImage: `linear-gradient(to bottom, ${theme.bg}00, ${theme.bg})` }} />}
        <View style={[styles.container, { backgroundColor: theme.bg, paddingTop: at ? 0 : insets.top + 64 }]}>
          {error && (
            <ThemedText type="small" style={{ color: theme.error, opacity: 1 }} accessibilityRole="alert">
              {error}
            </ThemedText>
          )}

          {cafe && (
            <>
              {(cafe.area || vendor) && (
                <View style={[styles.pill, { backgroundColor: theme.card }]}>
                  <ThemedText type="small" style={styles.caps}>
                    {vendor && !at ? 'Pop-up · No fixed location' : cafe.area}
                  </ThemedText>
                </View>
              )}
              <ThemedText type="title">{cafe.name}</ThemedText>
              <ThemedText type="small">
                {rating !== null && (
                  <ThemedText type="small" style={{ color: theme.star, opacity: 1 }}>
                    ★ {rating.toFixed(1)} ·{' '}
                  </ThemedText>
                )}
                {count} {count === 1 ? 'sip' : 'sips'}
              </ThemedText>

              {/* One row that scrolls sideways when the chips don't fit. */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.chips}>
                <ActionChip
                  icon={{ ios: 'arrow.triangle.turn.up.right.diamond', android: 'directions' }}
                  label="Directions"
                  onPress={directions}
                />
                <ActionChip
                  icon={{ ios: favorite ? 'heart.fill' : 'heart', android: 'favorite' }}
                  label={favorite ? 'Favorited' : 'Favorite'}
                  onPress={toggleFavorite}
                  disabled={favBusy}
                  active={favorite}
                  activeColor={theme.pink}
                />
                <ActionChip
                  icon={{ ios: bookmark ? 'bookmark.fill' : 'bookmark', android: 'bookmark' }}
                  label={bookmark ? 'Saved' : 'Save'}
                  onPress={toggleBookmark}
                  disabled={markBusy}
                  active={bookmark}
                  activeColor={theme.star}
                  accessibilityLabel={bookmark ? 'Remove from Want to try' : 'Save to Want to try'}
                />
                <ActionChip
                  icon={{ ios: 'text.badge.plus', android: 'playlist_add' }}
                  label="Add to list"
                  onPress={() => router.push({ pathname: '/save/[id]', params: { id } })}
                />
              </ScrollView>

              {shownEvents.length > 0 && (
                <>
                  <ThemedText style={styles.heading}>
                    {vendor ? `Appearances · ${events.length}` : 'Events here'}
                  </ThemedText>
                  <View style={[styles.eventsCard, { backgroundColor: theme.card }]}>
                    {shownEvents.map((e) => (
                      <EventRow key={e.id} event={e} note={isPast(e) ? `Past · ${whenText(e)}` : undefined} />
                    ))}
                  </View>
                </>
              )}

              {photos.length > 0 && (
                <>
                  <ThemedText style={styles.heading}>Photos</ThemedText>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photos}>
                    {photos.map((ph) => (
                      <Pressable
                        key={ph.path}
                        onPress={() =>
                          router.push({
                            pathname: '/sip/[id]',
                            params: { id: ph.sip_id },
                          })
                        }
                        accessibilityRole="button"
                        accessibilityLabel="Open this photo's sip">
                        <Image source={{ uri: photoUrl(ph.path) }} style={styles.photo} contentFit="cover" transition={150} />
                      </Pressable>
                    ))}
                  </ScrollView>
                </>
              )}

              <View style={styles.headingRow}>
                <ThemedText style={styles.heading}>Reviews</ThemedText>
                {count > 0 && (
                  <Pressable
                    onPress={() =>
                      router.push({
                        pathname: '/cafe/reviews/[id]',
                        params: { id },
                      })
                    }
                    accessibilityRole="button"
                    hitSlop={8}>
                    <ThemedText type="small" style={{ color: theme.star, opacity: 1 }}>
                      See all {count}
                    </ThemedText>
                  </Pressable>
                )}
              </View>
              {count === 0 && <ThemedText type="small">No sips here yet. Be the first.</ThemedText>}
              {tags.length > 0 && (
                <View style={styles.tags}>
                  {tags.map((t) => (
                    <View key={t.name} style={[styles.tag, { backgroundColor: theme.card }]}>
                      <ThemedText type="small" style={{ opacity: 1 }}>
                        {t.name} · {t.count}
                      </ThemedText>
                    </View>
                  ))}
                </View>
              )}
              {carousel.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.carousel}>
                  {carousel.map((r, i) => (
                    <ReviewCard
                      key={`${r.id}-${loads}`}
                      review={r}
                      liked={liked.has(r.id)}
                      label={i === 0 ? 'Top review' : 'Recent'}
                      compact
                    />
                  ))}
                </ScrollView>
              )}

              {menu.length > 0 && (
                <>
                  <View style={styles.headingRow}>
                    <ThemedText style={styles.heading}>Menu</ThemedText>
                    <Pressable
                      onPress={() =>
                        router.navigate({
                          pathname: '/log',
                          params: { placeId: id },
                        })
                      }
                      accessibilityRole="button"
                      accessibilityLabel="Add a drink by logging a sip"
                      style={[styles.add, { backgroundColor: theme.primary }]}>
                      <ThemedText
                        type="small"
                        style={{
                          color: theme.onPrimary,
                          opacity: 1,
                          fontWeight: '600',
                        }}>
                        + Add
                      </ThemedText>
                    </Pressable>
                  </View>
                  <View style={[styles.menu, { backgroundColor: theme.card }]}>
                    {menu.map((m, i) => (
                      <Pressable
                        onPress={() => router.push({ pathname: '/drink/[name]', params: { name: m.name } })}
                        accessibilityRole="button"
                        key={m.name}
                        style={[
                          styles.menuRow,
                          i > 0 && {
                            borderTopWidth: StyleSheet.hairlineWidth,
                            borderColor: theme.text + '22',
                          },
                        ]}
                        accessibilityLabel={`${m.name}, rated ${m.rating.toFixed(1)}, ${m.sips} sips`}>
                        <View style={styles.flex}>
                          <ThemedText style={{ fontWeight: '600' }}>{m.name}</ThemedText>
                          <ThemedText type="small">
                            {m.price != null ? `₱${Math.round(m.price)} · ` : ''}
                            {m.sips} {m.sips === 1 ? 'sip' : 'sips'}
                          </ThemedText>
                        </View>
                        <ThemedText style={{ fontWeight: '600' }}>★ {m.rating.toFixed(1)}</ThemedText>
                      </Pressable>
                    ))}
                  </View>
                </>
              )}

              <Pressable
                onPress={() => router.push({ pathname: '/suggest', params: { placeId: id } })}
                accessibilityRole="button"
                style={[styles.suggest, { borderColor: theme.text + '22' }]}>
                <ThemedText type="small" style={{ opacity: 1 }}>
                  ✎ Suggest an edit
                </ThemedText>
              </Pressable>

              {/* Required by OpenStreetMap's license (ODbL) for spots that came from it. */}
              {cafe.osm_id && (
                <ThemedText type="small" style={styles.attribution}>
                  © OpenStreetMap contributors
                </ThemedText>
              )}
            </>
          )}
        </View>
      </Animated.ScrollView>

      {/* Keeps the status bar readable over the map and over content scrolling under it. */}
      <View
        pointerEvents="none"
        style={[
          styles.fade,
          { top: 0, height: insets.top + 50, experimental_backgroundImage: `linear-gradient(to bottom, ${theme.bg}B3, ${theme.bg}00)` },
        ]}
      />

      <Pressable
        onPress={() => router.back()}
        accessibilityRole="button"
        accessibilityLabel="Back"
        hitSlop={8}
        style={[styles.circle, styles.back, { backgroundColor: theme.card, top: insets.top + 8 }]}>
        <ThemedText style={styles.chevron}>‹</ThemedText>
      </Pressable>

      {cafe && (
        <Pressable
          onPress={() => router.navigate({ pathname: '/log', params: { placeId: cafe.id } })}
          accessibilityRole="button"
          style={[styles.fab, { backgroundColor: theme.primary, bottom: insets.bottom + 20 }]}>
          <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>+ Log a sip</ThemedText>
        </Pressable>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flexGrow: 1, gap: 12, padding: 20, paddingBottom: 140 },
  circle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  back: { position: 'absolute', left: 20 },
  map: { position: 'absolute', top: 0, left: 0, right: 0 },
  grow: { flexGrow: 1 },
  fade: { position: 'absolute', left: 0, right: 0 },
  pin: { alignItems: 'center' },
  pinHead: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 4px 10px rgba(58, 22, 18, 0.25)',
  },
  pinTip: { width: 12, height: 12, marginTop: -7, transform: [{ rotate: '45deg' }], borderRadius: 2 },
  chevron: { fontSize: 28, lineHeight: 30 },
  pill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 14,
  },
  caps: { textTransform: 'uppercase', letterSpacing: 1, fontSize: 12 },
  chips: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingVertical: 2 },
  eventsCard: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 4 },
  heading: {
    fontFamily: fonts.serif,
    fontSize: 22,
    fontWeight: '600',
    marginTop: 12,
  },
  headingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 14 },
  bleed: { marginHorizontal: -20 },
  carousel: { gap: 12, paddingHorizontal: 20 },
  add: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 16 },
  menu: { borderRadius: 20, paddingHorizontal: 16 },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  photos: { gap: 10 },
  photo: { width: 140, height: 180, borderRadius: 18 },
  suggest: { alignSelf: 'center', marginTop: 16, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 20, borderWidth: 1 },
  attribution: { textAlign: 'right', fontSize: 12 },
  fab: {
    position: 'absolute',
    right: 20,
    paddingHorizontal: 22,
    minHeight: 50,
    borderRadius: 25,
    justifyContent: 'center',
  },
});
