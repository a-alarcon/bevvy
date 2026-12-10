import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useEffectEvent, useState } from 'react';
import { SymbolView } from 'expo-symbols';
import { Linking, Platform, ScrollView, Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import Animated, { Extrapolation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chevron } from '@/components/chevron';
import { Pressable } from '@/components/pressable';
import { ActionChip } from '@/components/action-chip';
import { Avatar } from '@/components/avatar';
import { showSheet } from '@/components/dialogs';
import { tileFill } from '@/components/sip-card';
import { DRINK_TYPES } from '@/components/sip-form';
import { EventRow } from '@/components/event-row';
import { GoogleAttribution } from '@/components/google-attribution';
import { MapPin, pinAnchor } from '@/components/map-pin';
import { ReviewCard } from '@/components/review-card';
import { SaveToSheet } from '@/components/save-to-sheet';
import { SocialsSheet, socialsOf } from '@/components/socials-sheet';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { SkeletonPage } from '@/components/skeleton';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useProfile } from '@/hooks/use-profile';
import { photoUrl } from '@/lib/photos';
import { BEVVY_TRUSTED_AT, blendedRating } from '@/lib/explore';
import { GOOGLE_SEARCH, googleContact, googleDetails, googleRatings, type GoogleContact, type GoogleRating } from '@/lib/places';
import { byRelevance, loadMine, loadReviews, menuFrom, mergeMenu, summaryOf, tagsFrom, type MenuItem, type Review } from '@/lib/reviews';
import { daysUntil, EVENT_COLUMNS, isPast, openDirections, whenText, whereText, type BevvyEvent } from '@/lib/events';
import { haptic } from '@/lib/preferences';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

type Cafe = {
  id: string;
  name: string | null;
  area: string | null;
  lat: number | null;
  lng: number | null;
  osm_id: string | null;
  google_place_id: string | null;
  ig_handle: string | null;
  tiktok_handle: string | null;
  facebook_handle: string | null;
  website: string | null;
  kind: 'venue' | 'vendor';
  brand: string | null;
  bevvy_score: number | null;
};

// shortcut: hours and phone come live from Google only; no branch list yet.
const MENU_PAGE_ROWS = 5;

export default function CafeScreen() {
  // gname/garea/glat/glng: a Google spot's live details, passed from Explore (Bevvy may store only its ID).
  const { id, gname, garea, glat, glng } = useLocalSearchParams<{
    id: string;
    gname?: string;
    garea?: string;
    glat?: string;
    glng?: string;
  }>();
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
  const [following, setFollowing] = useState<Set<string>>(new Set());
  // Hours and phone, live from Google for Google spots (never stored). today: index into Google's Monday-first week.
  const [contact, setContact] = useState<(GoogleContact & { today: number }) | null>(null);
  const [showWeek, setShowWeek] = useState(false);
  const [official, setOfficial] = useState<MenuItem[]>([]);
  const [allAppearances, setAllAppearances] = useState(false);
  const [sheet, setSheet] = useState<'save' | 'socials' | null>(null);

  // Reload on focus so likes and new sips show after you come back.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        const [c, r, p, f, b] = await Promise.all([
          supabase.from('places').select('id, name, area, lat, lng, osm_id, google_place_id, ig_handle, tiktok_handle, facebook_handle, website, kind, brand, bevvy_score').eq('id', id).single(),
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
        // Branches share one menu through their brand.
        const m = c.data?.brand
          ? await supabase.from('menu_items').select('name, section, price, checked_on').eq('brand', c.data.brand).order('sort')
          : null;
        // A Google spot has no stored name or location: use what Explore passed, and look up the rest live.
        let cafeRow = c.data;
        if (cafeRow && !cafeRow.name && cafeRow.google_place_id) {
          const live =
            gname && glat && glng
              ? null
              : await googleDetails([cafeRow.google_place_id]).then(
                  (g) => g[0] ?? null,
                  () => null,
                );
          cafeRow = {
            ...cafeRow,
            name: gname || live?.name || 'Google Maps spot',
            area: garea || live?.area || null,
            lat: glat ? Number(glat) : (live?.lat ?? null),
            lng: glng ? Number(glng) : (live?.lng ?? null),
          };
        }
        if (cancelled) return;
        setError(c.error?.message ?? r.error ?? null);
        setCafe(cafeRow);
        setReviews(r.reviews);
        setOfficial(m?.data ?? []);
        setLiked(mine.liked);
        setLoads((n) => n + 1);
        setPhotos(p.data ?? []);
        setFavorite(!!f.data);
        setBookmark(!!b.data);
      })();
      return () => {
        cancelled = true;
      };
    }, [id, userId, gname, garea, glat, glng]),
  );

  // People you follow, for "Arlson and Jed logged sips here".
  useEffect(() => {
    if (!userId) return;
    supabase
      .from('follows')
      .select('followee_id')
      .eq('follower_id', userId)
      .then(({ data }) => setFollowing(new Set((data ?? []).map((f) => f.followee_id as string))));
  }, [userId]);

  const googleId = cafe?.google_place_id;
  useEffect(() => {
    if (!googleId || !GOOGLE_SEARCH) return; // shortcut: Google is testing-only, so other spots have no hours or phone yet
    let cancelled = false;
    googleContact(googleId).then(
      (c) => !cancelled && setContact({ ...c, today: (new Date().getDay() + 6) % 7 }),
      () => {}, // the card just leaves the rows out
    );
    return () => {
      cancelled = true;
    };
  }, [googleId]);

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
  // Like Explore: below BEVVY_TRUSTED_AT sips the header's ★ leans on the starting score, or Google's rating (testing only).
  const [gRating, setGRating] = useState<GoogleRating | null>(null);
  const lookup = GOOGLE_SEARCH && cafe && cafe.bevvy_score == null && count < BEVVY_TRUSTED_AT ? cafe : null;
  const loadRating = useEffectEvent(() => {
    if (lookup) googleRatings([lookup]).then((m) => setGRating(m.get(lookup.id) ?? null), () => {});
  });
  const lookupKey = lookup ? `${lookup.id}-${lookup.name}` : ''; // a Google spot's name arrives a moment later
  useEffect(() => {
    if (lookupKey) loadRating();
  }, [lookupKey]);
  const own = summaryOf(reviews).taste;
  const blended = blendedRating(own !== null ? { sips: count, avg: own } : undefined, gRating ?? undefined, cafe?.bevvy_score);
  const rating = blended?.avg ?? null;
  const tags = tagsFrom(reviews).slice(0, 5);
  // Top details (design p.96): neighborhood pill, most-logged drink as the kind of spot, full address.
  const parts = cafe?.area?.split(',').map((x) => x.trim()) ?? [];
  const neighborhood = parts.slice(-2).join(', ');
  const fullAddress = parts.length > 2 ? cafe?.area : null;
  const typeCount = new Map<string, number>();
  for (const r of reviews) typeCount.set(r.drink_type, (typeCount.get(r.drink_type) ?? 0) + 1);
  const topType = [...typeCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const kindLabel = DRINK_TYPES.find((d) => d.value === topType)?.label;
  const friends = [...new Map(reviews.filter((r) => following.has(r.user_id)).map((r) => [r.user_id, r])).values()];
  const friendName = (r: Review) => r.profiles?.display_name || r.profiles?.username || 'Someone';
  const friendsText =
    friends.length === 0
      ? ''
      : friends.length === 1
        ? `${friendName(friends[0])} logged a sip here`
        : friends.length === 2
          ? `${friendName(friends[0])} and ${friendName(friends[1])} logged sips here`
          : `${friendName(friends[0])}, ${friendName(friends[1])} and ${friends.length - 2} more logged sips here`;
  const nextEvent = vendor ? null : (shownEvents[0] ?? null);
  const otherEvents = vendor ? shownEvents : shownEvents.slice(1);
  const fullMenu = mergeMenu(official, menuFrom(reviews));
  // Grouped like the cafe's own menu; drinks people logged that it doesn't list go last.
  const sectionOf = (m: { section: string | null }) => m.section ?? 'Logged on Bevvy';
  const menuSections = [...new Set(fullMenu.map(sectionOf))];
  // Pages of at most MENU_PAGE_ROWS drinks, so a long section doesn't leave a tall empty gap under the short ones.
  const menuPages = menuSections.flatMap((sec) => {
    const items = fullMenu.filter((m) => sectionOf(m) === sec);
    const n = Math.ceil(items.length / MENU_PAGE_ROWS);
    const size = Math.ceil(items.length / n); // even split: 6 drinks make 3 + 3, not 5 + 1
    return Array.from({ length: n }, (_, i) => ({ sec, part: n > 1 ? `${i + 1}/${n}` : null, items: items.slice(i * size, (i + 1) * size) }));
  });
  const { width: screenWidth } = useWindowDimensions();
  // Full width for one section; otherwise leave a peek of the next page so it reads as swipeable.
  const menuPageWidth = screenWidth - 40 - (menuPages.length > 1 ? 36 : 0);
  // Newest check across the menu, e.g. "Dec 2026". Menus taken from delivery apps carry names only, so no price note.
  const menuAsOf = official.some((o) => o.price != null)
    ? new Date(official.map((o) => o.checked_on).sort().at(-1)! + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
    : null;
  const myVisits = reviews.filter((r) => r.user_id === userId).length;
  // The carousel: the most relevant review first, then the newest others.
  const top = [...reviews].sort(byRelevance)[0];
  const carousel = top ? [top, ...reviews.filter((r) => r.id !== top.id).slice(0, 4)] : [];

  const openSaveTo = () => setSheet('save');
  const socials = cafe ? socialsOf(cafe) : [];
  const openSocials = () => setSheet('socials');

  // Want to try: flips at once and flips back if the database says no.
  async function toggleBookmark() {
    if (!userId) return;
    const next = !bookmark;
    haptic();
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
    haptic();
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
    openDirections([cafe.name, cafe.area].filter(Boolean).join(', '), cafe.lat, cafe.lng);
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

  // Pop-up page (design p.105): no fixed place, so its appearances lead.
  const upcoming = events.filter((e) => !isPast(e)); // soonest first
  const next = upcoming[0] ?? null;
  const inDays = next ? daysUntil(next) : 0;
  const appearances = allAppearances ? events : events.slice(0, 4);
  const share = () => cafe && Share.share({ message: [cafe.name, cafe.area].filter(Boolean).join(' · ') + ' on Bevvy' });
  const eventDirections = (e: BevvyEvent) =>
    e.venue ? openDirections(e.venue.name ?? whereText(e), e.venue.lat, e.venue.lng) : e.address && openDirections(e.address, null, null);
  const tile = (key: string, icon: { ios: string; android: string }, label: string, onPress: () => void, dark = false, on = false) => (
    <Pressable
      key={key}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[styles.tile, { backgroundColor: dark ? theme.primary : theme.card }]}>
      <SymbolView name={icon as never} size={20} tintColor={dark ? theme.onPrimary : on ? theme.pink : theme.text} />
      <ThemedText type="small" style={{ opacity: 1, color: dark ? theme.onPrimary : theme.text }} numberOfLines={1}>
        {label}
      </ThemedText>
    </Pressable>
  );
  const vendorTop = cafe && (
    <>
      <View style={[styles.vendorCard, tileFill(theme.pink)]}>
        <View style={[styles.row, styles.vendorTop]}>
          <View style={[styles.vendorAvatar, { backgroundColor: theme.paper }]}>
            <ThemedText style={[styles.vendorInitial, { color: theme.pink }]}>{(cafe.name ?? '?').trim()[0]?.toUpperCase()}</ThemedText>
          </View>
          <View style={[styles.flex, { gap: 6 }]}>
            <View style={[styles.vendorPill, { backgroundColor: theme.paper + 'CC' }]}>
              <ThemedText type="small" style={[styles.caps, { color: theme.pink }]} numberOfLines={1}>
                Pop-up
              </ThemedText>
            </View>
            <ThemedText style={[styles.vendorName, { color: theme.onDrink }]} numberOfLines={2}>
              {cafe.name}
            </ThemedText>
            {/* The full handle lives here: the quarter-width tile below cut long ones off. */}
            {socials.length > 0 && (
              <Pressable onPress={openSocials} accessibilityRole="button" accessibilityLabel={`${cafe.name ?? 'This pop-up'} on ${socials[0].label}`}>
                <ThemedText type="small" style={{ color: theme.onDrink, opacity: 1, fontWeight: '600' }} numberOfLines={1}>
                  {socials[0].handle}
                </ThemedText>
              </Pressable>
            )}
          </View>
        </View>
        <ThemedText type="small" style={{ color: theme.onDrink, opacity: 1 }}>
          {rating !== null ? `★ ${rating.toFixed(1)} · ` : ''}
          {count} {count === 1 ? 'sip' : 'sips'} · {events.length} {events.length === 1 ? 'appearance' : 'appearances'}
        </ThemedText>
      </View>

      <View style={styles.tiles}>
        {socials.length > 1 && tile('socials', { ios: 'at', android: 'alternate_email' }, 'Socials', openSocials, true)}
        {socials.length === 1 && tile('socials', socials[0].icon as { ios: string; android: string }, socials[0].label, openSocials, true)}
        {tile('save', { ios: bookmark ? 'bookmark.fill' : 'bookmark', android: 'bookmark' }, bookmark ? 'Saved' : 'Save', openSaveTo, false, bookmark)}
        {tile('fav', { ios: favorite ? 'heart.fill' : 'heart', android: 'favorite' }, favorite ? 'Favorited' : 'Favorite', toggleFavorite, false, favorite)}
        {tile('share', { ios: 'square.and.arrow.up', android: 'share' }, 'Share', share)}
      </View>

      {next && (
        <View style={[styles.nextCard, { backgroundColor: theme.card }]}>
          <View style={styles.headingRow}>
            <ThemedText type="small" style={[styles.caps, { color: theme.drink.matcha }]}>
              Next appearance
            </ThemedText>
            <View style={[styles.badge, { backgroundColor: theme.drink.matcha + '26' }]}>
              <ThemedText type="small" style={{ opacity: 1, color: theme.drink.matcha, fontWeight: '600' }}>
                {inDays <= 0 ? 'Now' : inDays === 1 ? 'Tomorrow' : `In ${inDays} days`}
              </ThemedText>
            </View>
          </View>
          <ThemedText style={styles.nextTitle}>{next.name}</ThemedText>
          <ThemedText type="small">{whenText(next)}</ThemedText>
          <ThemedText type="small" numberOfLines={1}>
            {[whereText(next), next.venue && next.address].filter(Boolean).join(' · ')}
          </ThemedText>
          <View style={styles.nextButtons}>
            <Pressable
              onPress={() => router.push({ pathname: '/event/[id]', params: { id: next.id } })}
              accessibilityRole="button"
              style={[styles.nextButton, { backgroundColor: theme.primary }]}>
              <ThemedText style={{ fontWeight: '600', color: theme.onPrimary }}>View event</ThemedText>
            </Pressable>
            {(next.venue || next.address) && (
              <Pressable
                onPress={() => eventDirections(next)}
                accessibilityRole="button"
                style={[styles.nextButton, { backgroundColor: theme.text + '12' }]}>
                <ThemedText style={{ fontWeight: '600' }}>Directions</ThemedText>
              </Pressable>
            )}
          </View>
        </View>
      )}

      {events.length > 0 && (
        <>
          <ThemedText style={styles.heading}>Appearances</ThemedText>
          <View style={[styles.menu, { backgroundColor: theme.card }]}>
            {appearances.map((e, i) => {
              const d = new Date(e.starts_at);
              return (
                <Pressable
                  key={e.id}
                  onPress={() => router.push({ pathname: '/event/[id]', params: { id: e.id } })}
                  accessibilityRole="button"
                  accessibilityLabel={`${e.name}, ${whenText(e)}${isPast(e) ? ', past' : ''}`}
                  style={[styles.menuRow, { opacity: isPast(e) ? 0.6 : 1 }, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.text + '22' }]}>
                  <View style={styles.dateCol}>
                    <ThemedText style={styles.dateDay}>{String(d.getDate()).padStart(2, '0')}</ThemedText>
                    <ThemedText type="small" style={styles.caps}>
                      {d.toLocaleDateString(undefined, { month: 'short' })}
                    </ThemedText>
                  </View>
                  <View style={styles.flex}>
                    <ThemedText style={{ fontWeight: '600' }} numberOfLines={1}>
                      {e.name}
                    </ThemedText>
                    <ThemedText type="small" numberOfLines={1}>
                      {whereText(e) || e.address}
                    </ThemedText>
                  </View>
                  <Chevron />
                </Pressable>
              );
            })}
          </View>
          {events.length > 4 && (
            <Pressable onPress={() => setAllAppearances((a) => !a)} accessibilityRole="button" hitSlop={8} style={{ alignSelf: 'center' }}>
              <ThemedText type="small" style={{ color: theme.star, opacity: 1, fontWeight: '600' }}>
                {allAppearances ? 'Show fewer' : `See all ${events.length} appearances`}
              </ThemedText>
            </Pressable>
          )}
        </>
      )}
    </>
  );
  const cafeTop = cafe && (
    <>
      {cafe.area && (
        <View style={[styles.pill, { backgroundColor: theme.card }]}>
          <SymbolView name={{ ios: 'mappin', android: 'location_on' }} size={12} tintColor={theme.text} />
          <ThemedText type="small" style={styles.caps} numberOfLines={1}>
            {neighborhood}
          </ThemedText>
        </View>
      )}
      <ThemedText type="title">{cafe.name}</ThemedText>
      <View style={styles.metaRow}>
        {kindLabel && (
          <View style={[styles.kind, { backgroundColor: theme.text + '12' }]}>
            <ThemedText type="small" style={{ opacity: 1 }}>
              {kindLabel}
            </ThemedText>
          </View>
        )}
        <ThemedText type="small">
          {rating !== null && (
            <>
              <ThemedText type="small" style={{ color: theme.star, opacity: 1 }}>
                ★{' '}
              </ThemedText>
              <ThemedText type="small" style={{ opacity: 1, fontWeight: '700' }}>
                {rating.toFixed(1)}
              </ThemedText>
              {' · '}
            </>
          )}
          {count} {count === 1 ? 'sip' : 'sips'}
          {blended?.google ? ' · with Google rating' : ''}
          {blended?.pick ? ' · Bevvy pick' : ''}
        </ThemedText>
      </View>
      {fullAddress && <ThemedText type="small">{fullAddress}</ThemedText>}
      {blended?.google && <GoogleAttribution />}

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
        <ActionChip icon={{ ios: 'text.badge.plus', android: 'playlist_add' }} label="Add to list" onPress={openSaveTo} />
        {socials.length > 0 && <ActionChip icon={{ ios: 'at', android: 'alternate_email' }} label="Socials" onPress={openSocials} />}
      </ScrollView>
    </>
  );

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
            <Marker coordinate={at} {...pinAnchor(44)}>
              <MapPin color={theme.drink.ube} size={44} plain />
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

          {!cafe && !error && <SkeletonPage />}
          {cafe && (
            <>
              {vendor ? vendorTop : cafeTop}

              {friends.length > 0 && (
                <View style={[styles.friends, { backgroundColor: theme.card }]}>
                  <View style={styles.faces}>
                    {friends.slice(0, 3).map((r, i) => (
                      <View key={r.user_id} style={[styles.face, i > 0 && styles.faceOverlap, { borderColor: theme.card }]}>
                        <Avatar name={friendName(r)} size={30} userId={r.user_id} />
                      </View>
                    ))}
                  </View>
                  <View style={styles.flex}>
                    <ThemedText type="small" style={{ opacity: 1, fontWeight: '600' }} numberOfLines={2}>
                      {friendsText}
                    </ThemedText>
                    <ThemedText type="small">Their takes show up in Reviews</ThemedText>
                  </View>
                </View>
              )}

              {nextEvent && (
                <Pressable
                  onPress={() => router.push({ pathname: '/event/[id]', params: { id: nextEvent.id } })}
                  accessibilityRole="button"
                  accessibilityLabel={`Happening here: ${nextEvent.name}`}
                  style={[styles.banner, tileFill(theme.pink)]}>
                  <View style={[styles.dateTile, { backgroundColor: theme.paper }]}>
                    <ThemedText style={[styles.dateMonth, { color: theme.pink }]}>
                      {new Date(nextEvent.starts_at).toLocaleDateString(undefined, { month: 'short' })}
                    </ThemedText>
                    <ThemedText style={styles.dateDay}>{new Date(nextEvent.starts_at).getDate()}</ThemedText>
                  </View>
                  <View style={styles.flex}>
                    <ThemedText type="small" style={[styles.caps, { color: theme.onDrink, opacity: 0.9 }]}>
                      Happening here
                    </ThemedText>
                    <ThemedText style={[styles.bannerTitle, { color: theme.onDrink }]} numberOfLines={1}>
                      {nextEvent.name}
                    </ThemedText>
                  </View>
                  <Chevron color={theme.onDrink} size={16} />
                </Pressable>
              )}

              {!vendor && otherEvents.length > 0 && (
                <>
                  <ThemedText style={styles.heading}>More events here</ThemedText>
                  <View style={[styles.eventsCard, { backgroundColor: theme.card }]}>
                    {otherEvents.map((e) => (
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

              {fullMenu.length > 0 && (
                <>
                  <ThemedText style={styles.heading}>Menu</ThemedText>
                  {/* Sections side by side like menu pages (swipe), each one's drinks listed top to bottom. */}
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    snapToInterval={menuPageWidth + 12}
                    decelerationRate="fast"
                    style={styles.bleed}
                    contentContainerStyle={styles.menuPages}>
                    {menuPages.map(({ sec, part, items }, pi) => {
                      return (
                        <View key={`${sec}-${part}`} style={[styles.menuPage, { width: menuPageWidth, backgroundColor: theme.card }]}>
                          <View style={styles.menuPageHead}>
                            <ThemedText style={styles.menuPageTitle} numberOfLines={1}>
                              {sec}
                              {part && <ThemedText type="small"> · {part}</ThemedText>}
                            </ThemedText>
                            {menuPages.length > 1 && (
                              <ThemedText type="small">
                                {pi + 1} of {menuPages.length}
                              </ThemedText>
                            )}
                          </View>
                          {items.map((m) => (
                            <Pressable
                              onPress={() => router.push({ pathname: '/drink/[name]', params: { name: m.name } })}
                              accessibilityRole="button"
                              key={m.name}
                              style={[styles.menuItem, { borderTopColor: theme.text + '1A' }]}
                              accessibilityLabel={[m.name, m.listed != null && `${Math.round(m.listed)} pesos`, m.rating != null && `rated ${m.rating.toFixed(1)}`, `${m.sips} sips`].filter(Boolean).join(', ')}>
                              <View style={styles.flex}>
                                <ThemedText numberOfLines={2}>{m.name}</ThemedText>
                                {m.rating != null && (
                                  <ThemedText type="small">
                                    ★ {m.rating.toFixed(1)} · {m.sips} {m.sips === 1 ? 'sip' : 'sips'}
                                  </ThemedText>
                                )}
                              </View>
                              <ThemedText style={styles.menuPrice}>
                                {m.listed != null ? `₱${Math.round(m.listed)}` : m.paid != null ? `~₱${Math.round(m.paid)}` : ''}
                              </ThemedText>
                            </Pressable>
                          ))}
                        </View>
                      );
                    })}
                  </ScrollView>
                  {menuAsOf && (
                    <ThemedText type="small" style={styles.attribution}>
                      Menu prices as of {menuAsOf}; may have changed
                    </ThemedText>
                  )}
                </>
              )}

              {/* Details (design p.99). */}
              <ThemedText style={styles.heading}>Details</ThemedText>
              <View style={[styles.menu, { backgroundColor: theme.card }]}>
                {[
                  cafe.area && { label: 'Address', value: cafe.area },
                  { label: 'Category', value: vendor ? 'Pop-up' : (kindLabel ?? 'Cafe') },
                  contact &&
                    contact.hours.length > 0 && {
                      label: showWeek ? 'Hours · tap to close' : 'Hours · tap for the week',
                      value: showWeek
                        ? contact.hours.join('\n')
                        : [
                            contact.openNow === null ? null : contact.openNow ? 'Open now' : 'Closed now',
                            contact.hours[contact.today]?.replace(/^[^:]+:\s*/, ''),
                          ]
                            .filter(Boolean)
                            .join(' · '),
                      onPress: () => setShowWeek((w) => !w),
                    },
                  contact?.phone && {
                    label: 'Phone',
                    value: contact.phone,
                    onPress: () => Linking.openURL(`tel:${(contact.dial ?? contact.phone ?? '').replace(/[^+\d]/g, '')}`),
                  },
                  socials.length > 0 && {
                    label: socials.length === 1 ? socials[0].label : 'Socials',
                    value: socials.length === 1 ? socials[0].handle : socials.map((x) => x.label).join(' · '),
                    onPress: openSocials,
                  },
                  myVisits > 0 &&
                    userId && {
                      label: 'Your stamp',
                      value: `Stamped ${myVisits} ${myVisits === 1 ? 'time' : 'times'} · View in passport`,
                      onPress: () => router.push({ pathname: '/passport/[id]', params: { id: userId } }),
                    },
                ]
                  .filter((d): d is { label: string; value: string; onPress?: () => void } => !!d)
                  .map((d, i) => (
                    <Pressable
                      key={d.label}
                      onPress={d.onPress}
                      disabled={!d.onPress}
                      accessibilityRole={d.onPress ? 'button' : 'text'}
                      style={[styles.menuRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.text + '22' }]}>
                      <View style={styles.flex}>
                        <ThemedText type="small">{d.label}</ThemedText>
                        <ThemedText style={{ fontWeight: '600', color: d.onPress ? theme.star : theme.text }}>{d.value}</ThemedText>
                      </View>
                    </Pressable>
                  ))}
                <Pressable
                  onPress={() => router.push({ pathname: '/suggest', params: { placeId: id } })}
                  accessibilityRole="button"
                  style={[styles.menuRow, { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.text + '22' }]}>
                  <ThemedText style={{ fontWeight: '600', color: theme.star }}>Suggest an edit</ThemedText>
                </Pressable>
              </View>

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
        <Chevron back />
      </Pressable>

      {cafe && (
        <View style={[styles.rightButtons, { top: insets.top + 8 }]}>
          <Pressable
            onPress={() => Share.share({ message: [cafe.name, cafe.area].filter(Boolean).join(' · ') + ' on Bevvy' })}
            accessibilityRole="button"
            accessibilityLabel="Share"
            hitSlop={8}
            style={[styles.circle, { backgroundColor: theme.card }]}>
            <SymbolView name={{ ios: 'square.and.arrow.up', android: 'share' }} size={18} tintColor={theme.text} />
          </Pressable>
          <Pressable
            onPress={() =>
              showSheet(
                [
                  { label: 'Save to…', onPress: openSaveTo },
                  { label: 'Suggest an edit', onPress: () => router.push({ pathname: '/suggest', params: { placeId: id } }) },
                ],
                cafe.name ?? undefined,
              )
            }
            accessibilityRole="button"
            accessibilityLabel="More"
            hitSlop={8}
            style={[styles.circle, { backgroundColor: theme.card }]}>
            <ThemedText style={{ fontSize: 18, lineHeight: 20, fontWeight: '700' }}>•••</ThemedText>
          </Pressable>
        </View>
      )}

      {cafe && (
        <Pressable
          onPress={() => router.navigate({ pathname: '/log', params: { placeId: cafe.id } })}
          accessibilityRole="button"
          style={[styles.fab, { backgroundColor: theme.primary, bottom: insets.bottom + 20 }]}>
          <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>+ Log a sip</ThemedText>
        </Pressable>
      )}

      {cafe && (
        <>
          <SaveToSheet
            placeId={cafe.id}
            name={cafe.name ?? 'This spot'}
            area={cafe.area}
            visible={sheet === 'save'}
            onClose={() => setSheet(null)}
            favorite={favorite}
            bookmark={bookmark}
            onFavorite={() => !favBusy && toggleFavorite()}
            onBookmark={() => !markBusy && toggleBookmark()}
          />
          <SocialsSheet name={cafe.name ?? 'This spot'} socials={socials} visible={sheet === 'socials'} onClose={() => setSheet(null)} />
        </>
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
  rightButtons: { position: 'absolute', right: 20, flexDirection: 'row', gap: 10 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  kind: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10 },
  friends: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18 },
  faces: { flexDirection: 'row' },
  face: { borderWidth: 2, borderRadius: 17 },
  faceOverlap: { marginLeft: -10 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 20, overflow: 'hidden' },
  dateTile: { width: 44, height: 48, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }, // banner radius 20 minus its 12 padding
  dateMonth: { fontSize: 11, lineHeight: 13, fontWeight: '700', textTransform: 'uppercase' },
  dateDay: { fontFamily: fonts.serif, fontSize: 20, lineHeight: 24, fontWeight: '700' },
  bannerTitle: { fontFamily: fonts.serif, fontSize: 18, lineHeight: 23, fontWeight: '700' },
  map: { position: 'absolute', top: 0, left: 0, right: 0 },
  grow: { flexGrow: 1 },
  fade: { position: 'absolute', left: 0, right: 0 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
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
  menu: { borderRadius: 20, paddingHorizontal: 16 },
  menuPages: { gap: 12, paddingHorizontal: 20 }, // pages stretch to one height, so the gap sits inside short cards
  menuPage: { borderRadius: 20, paddingHorizontal: 16, paddingBottom: 4 },
  menuPageHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, paddingTop: 16, paddingBottom: 10 },
  menuPageTitle: { fontWeight: '700', fontSize: 17, flexShrink: 1 },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth },
  menuPrice: { fontVariant: ['tabular-nums'] },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  photos: { gap: 10 },
  photo: { width: 140, height: 180, borderRadius: 18 },
  attribution: { textAlign: 'right', fontSize: 12 },
  // Pop-up page (design p.105).
  vendorCard: { borderRadius: 24, padding: 16, gap: 12 },
  // The circle stretches to the pill + name + handle block beside it, so it's always as tall as that text.
  vendorTop: { alignItems: 'stretch' },
  vendorAvatar: { aspectRatio: 1, minHeight: 64, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  vendorInitial: { fontFamily: fonts.serif, fontSize: 40, lineHeight: 48, fontWeight: '700' },
  vendorPill: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10 },
  vendorName: { fontFamily: fonts.serif, fontSize: 30, lineHeight: 36, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 14, paddingHorizontal: 4, borderRadius: 16 },
  nextCard: { borderRadius: 20, padding: 16, gap: 4 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  nextTitle: { fontWeight: '700', fontSize: 18, marginTop: 4 },
  nextButtons: { flexDirection: 'row', gap: 8, marginTop: 10 },
  nextButton: { flex: 1, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  dateCol: { width: 44, alignItems: 'center' },
  fab: {
    position: 'absolute',
    right: 20,
    paddingHorizontal: 22,
    minHeight: 50,
    borderRadius: 25,
    justifyContent: 'center',
  },
});
