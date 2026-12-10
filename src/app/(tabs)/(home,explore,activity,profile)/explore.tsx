import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import * as Location from 'expo-location';
import { Alert, AppState, Linking, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import MapView, { Marker, type Region } from 'react-native-maps';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chevron } from '@/components/chevron';
import { Pressable } from '@/components/pressable';
import { Avatar } from '@/components/avatar';
import { EventRow } from '@/components/event-row';
import { FollowButton } from '@/components/follow-button';
import { GoogleAttribution } from '@/components/google-attribution';
import { ListMosaic } from '@/components/list-mosaic';
import { initials, MapPin, pinAnchor } from '@/components/map-pin';
import { drinkColor, tileFill } from '@/components/sip-card';
import { DRINK_TYPES } from '@/components/sip-form';
import { escapeLike } from '@/components/spot-picker';
import { Surface } from '@/components/surface';
import { Segmented } from '@/components/segmented';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { refreshProfile, useProfile } from '@/hooks/use-profile';
import {
  addRecentSearch,
  BEVVY_TRUSTED_AT,
  blendedRating,
  clearRecentSearches,
  distanceKm,
  kmText,
  loadCafeStats,
  recentSearches,
  searchDrinks,
  type CafeStats,
  type DrinkStat,
} from '@/lib/explore';
import { EVENT_COLUMNS, loadUpcoming, type BevvyEvent } from '@/lib/events';
import { cityColor, cityOf, cityRegion, findMe, MANILA_CITIES } from '@/lib/location';
import { LIST_COLUMNS, spotsOf, spotsText, type List } from '@/lib/lists';
import {
  GOOGLE_SEARCH,
  googleOpenNow,
  googleRatings,
  newSessionToken,
  placeRowFor,
  searchGoogle,
  searchGoogleNearby,
  type GooglePin,
  type GooglePlace,
  type GoogleRating,
} from '@/lib/places';
import { photoUrl } from '@/lib/photos';
import { supabase } from '@/lib/supabase';
import { loadTaste } from '@/lib/taste';
import { dark, FLOAT_INSET, fonts, useTheme } from '@/theme';

type Spot = {
  id: string;
  name: string;
  area: string | null;
  lat: number | null;
  lng: number | null;
  google_place_id: string | null;
  serves?: string[] | null;
  bevvy_score?: number | null;
};
type Person = { id: string; username: string | null; display_name: string | null };
type Tab = 'all' | 'cafes' | 'drinks' | 'people' | 'lists' | 'events';

// Same default center as cafe search in src/lib/places.ts.
const MANILA = { latitude: 14.5995, longitude: 120.9842, latitudeDelta: 0.15, longitudeDelta: 0.15 };
const TABS: { value: Tab; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'cafes', label: 'Spots' },
  { value: 'events', label: 'Events' },
  { value: 'drinks', label: 'Drinks' },
  { value: 'people', label: 'People' },
  { value: 'lists', label: 'Lists' },
];

// Drink chips: what you log most comes first, then this default order.
const DRINK_ORDER = [
  'coffee',
  'matcha',
  'hojicha',
  'milk_tea',
  'tea',
  'fruit_tea',
  'ube',
  'chocolate',
  'cold_brew',
  'horchata',
  'frappe',
  'soda',
];
// Filter-only pills after the drink types: flavors, not something you log, matched from curated menus (places.serves).
const FLAVOR_PILLS = [
  { value: 'strawberry', label: 'Strawberry' },
  { value: 'sea_salt', label: 'Sea Salt' },
];
const rank = (order: string[], v: string) => (order.includes(v) ? order.indexOf(v) : order.length);

// shortcut: no opening hours (the schema has no hours).
// Distances are from the middle of the map, so no location permission is needed.
export default function ExploreScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { userId, profile } = useProfile();
  const [mode, setMode] = useState<'map' | 'search'>('map');
  const [pins, setPins] = useState<Spot[]>([]);
  const [stats, setStats] = useState<Map<string, CafeStats>>(new Map());
  const [gRatings, setGRatings] = useState<Map<string, GoogleRating>>(new Map()); // Google stars for spots with few sips
  const [region, setRegion] = useState(MANILA);
  const [drink, setDrink] = useState<string | null>(null);
  const [cityPick, setCityPick] = useState<string | null>(null); // a Browse by city tile: the map shows only that city's spots
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<Tab>('all');
  const [cafes, setCafes] = useState<Spot[]>([]);
  const [drinks, setDrinks] = useState<DrinkStat[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [lists, setLists] = useState<List[]>([]);
  const [following, setFollowing] = useState<Set<string>>(new Set());
  const [recent, setRecent] = useState(recentSearches);
  // Google results while testing (GOOGLE_SEARCH): shown, never stored except the place ID.
  const [googleCafes, setGoogleCafes] = useState<GooglePlace[]>([]);
  const [googlePins, setGooglePins] = useState<GooglePin[]>([]);
  const [googleBusy, setGoogleBusy] = useState(false);
  // The pin you tapped: shown as a glass card in place of Nearby (map callouts can't be styled). Tap the map to close.
  const [picked, setPicked] = useState<{ spot: Spot } | { google: GooglePin } | null>(null);
  // Where the map was when it opened or was last searched; "Search here" shows once it moves away from it.
  const [anchor, setAnchor] = useState<Region | null>(null);
  const [sessionToken] = useState(newSessionToken);
  const [myTypes, setMyTypes] = useState<string[]>([]);
  const map = useRef<MapView>(null);
  const [controlsBottom, setControlsBottom] = useState(0);
  const box = useRef({ w: 0, h: 0, sheetBottom: 0 }); // map size and where the Nearby card ends, for aroundMe

  /**
   * A region that puts `me` halfway between the top controls and the Nearby card instead of the screen's middle.
   * shortcut: iPhone only (Apple Maps centers on the whole view); Android's Google map keeps the plain middle.
   */
  function aroundMe(me: { latitude: number; longitude: number }, delta: number) {
    const { w, h, sheetBottom } = box.current;
    const plain = { ...me, latitudeDelta: delta, longitudeDelta: delta };
    if (Platform.OS !== 'ios' || !w || !h || !sheetBottom) return plain;
    // The card's top as if it were full: its real height changes with how many spots are in view, which moved
    // your dot a little every other tap.
    const sheetTop = sheetBottom - NEARBY_FULL_HEIGHT;
    // The map fits the region, so on a tall screen the width decides how much latitude shows top to bottom.
    const latSpan = Math.max(delta, (delta * Math.cos((me.latitude * Math.PI) / 180) * h) / w);
    const shiftPx = h / 2 - (controlsBottom + sheetTop) / 2;
    return { ...plain, latitude: me.latitude - (shiftPx / h) * latSpan };
  }
  const [locationOff, setLocationOff] = useState(false);
  const [city, setCity] = useState<string | null>(null); // null = not typing a city
  const [cityError, setCityError] = useState<string | null>(null);
  const [here, setHere] = useState<{ latitude: number; longitude: number } | null>(null); // you, if location is already allowed
  const [allCities, setAllCities] = useState(false);
  const [cityChosen, setCityChosen] = useState(false); // after picking a city, don't ask again this session
  const homeCity = profile?.home_city;

  // "Location is off" (design p.57): checked when Explore opens and when you come back from Settings.
  // Without location, start at your home city if you picked one.
  useEffect(() => {
    let flown = false;
    const check = () =>
      Location.getForegroundPermissionsAsync().then(async ({ status }) => {
        setLocationOff(status === 'denied');
        if (status !== 'granted' && homeCity && !flown) {
          flown = true;
          const r = await cityRegion(homeCity);
          if (r) {
            map.current?.animateToRegion(r, 0);
            setAnchor(r); // opening on your home city isn't "moving the map"
          }
        }
      });
    check();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => sub.remove();
  }, [homeCity]);

  // Opening zoom: tight enough to show your nearest START_SPOTS spots, never wider than START_DELTA.
  // Runs once, when both your location and the spots are in; the first of the two to arrive uses START_DELTA.
  const fitted = useRef(false);
  const centerOnMe = useEffectEvent((me: { latitude: number; longitude: number }, spots: Spot[] = pins) => {
    setHere(me);
    if (fitted.current) return;
    const r = aroundMe(me, startDelta(me, spots));
    map.current?.animateToRegion(r, spots.length ? 300 : 0);
    setRegion(r);
    setAnchor(r);
    if (spots.length) fitted.current = true;
  });
  const fitToSpots = useEffectEvent((spots: Spot[]) => here && spots.length && centerOnMe(here, spots));

  // Opens the map on where you are, like tapping locate. Asks only the first time; if location is off,
  // the "Location is off" card takes over. Also orders Browse by city.
  useEffect(() => {
    let cancelled = false;
    Location.requestForegroundPermissionsAsync().then(async ({ granted }) => {
      if (!granted) return;
      const pos = await Location.getLastKnownPositionAsync().catch(() => null);
      if (!pos || cancelled) return;
      centerOnMe({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function goToCity() {
    const name = city?.trim();
    if (!name) return;
    setCityError(null);
    const r = await cityRegion(name);
    if (!r) return setCityError("Couldn't find that city. Try another spelling.");
    map.current?.animateToRegion(r, 500);
    setCity(null);
    setCityChosen(true);
    if (userId)
      supabase
        .from('profiles')
        .update({ home_city: name })
        .eq('id', userId)
        .then(() => refreshProfile()); // remembered for next time
  }

  /** Fly the map back to you; asks for location the first time. */
  async function flyToMe() {
    const here = await findMe();
    if (!here) return;
    setCityPick(null);
    map.current?.animateToRegion(aroundMe(here, here.latitudeDelta), 500);
  }
  const [soon, setSoon] = useState<BevvyEvent[]>([]);
  const [events, setEvents] = useState<BevvyEvent[]>([]);
  const taste = myTypes.length ? myTypes : (profile?.loves ?? []); // before your first sips, what you picked in onboarding
  const drinkChips = [...DRINK_TYPES].sort(
    (a, b) => rank(taste, a.value) - rank(taste, b.value) || rank(DRINK_ORDER, a.value) - rank(DRINK_ORDER, b.value),
  );

  useEffect(() => {
    loadUpcoming(3).then(({ events }) => setSoon(events));
  }, []);

  useEffect(() => {
    if (userId) loadTaste(userId).then(({ taste }) => setMyTypes(taste.types.map((t) => t.type)));
  }, [userId]);

  const q = query.trim();
  const center = { latitude: region.latitude, longitude: region.longitude };

  // Only spots with a location can be pinned; hand-added ones show up in Search.
  useEffect(() => {
    // shortcut: loads up to 500 spots at once; switch to loading by visible map area when Bevvy has more.
    supabase
      .from('places')
      .select('id, name, area, lat, lng, google_place_id, serves, bevvy_score')
      .not('lat', 'is', null)
      .limit(500)
      .then(({ data }) => {
        setPins(data ?? []);
        fitToSpots(data ?? []); // location came first: now zoom to fit the spots
      });
  }, []);

  // Ratings, drink types and who you follow change as people log, so refresh on focus.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      Promise.all([loadCafeStats(), userId ? supabase.from('follows').select('followee_id').eq('follower_id', userId) : null]).then(
        ([s, f]) => {
          if (cancelled) return;
          setStats(s.stats);
          setFollowing(new Set((f?.data ?? []).map((r) => r.followee_id as string)));
        },
      );
      return () => {
        cancelled = true;
      };
    }, [userId]),
  );

  useEffect(() => {
    if (!q) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const like = `%${escapeLike(q.replace(/^@/, ''))}%`;
      // Two simple queries instead of one .or() filter, so commas or brackets in what people type can't break it.
      const person = (column: string) =>
        supabase.from('profiles').select('id, username, display_name').not('username', 'is', null).ilike(column, like).limit(20);
      const [byName, d, byUsername, byDisplay, ls, ev, g] = await Promise.all([
        supabase
          .from('places')
          .select('id, name, area, lat, lng, google_place_id, bevvy_score')
          .ilike('name', like)
          .order('name')
          .limit(30),
        searchDrinks(like),
        person('username'),
        person('display_name'),
        // Lists you're allowed to see whose name matches (RLS hides private and non-mutual ones).
        supabase.from('lists').select(LIST_COLUMNS).ilike('name', like).order('created_at', { ascending: false }).limit(20),
        // Newest first, so upcoming events come before old ones.
        supabase.from('events').select(EVENT_COLUMNS).ilike('name', like).order('starts_at', { ascending: false }).limit(20),
        GOOGLE_SEARCH && q.length >= 3 ? searchGoogle(q, sessionToken).catch(() => []) : Promise.resolve([]),
      ]);
      // Cafes where a matching drink was logged, after the ones whose name matches.
      const named = new Set((byName.data ?? []).map((c) => c.id));
      const extraIds = d.cafeIds.filter((id) => !named.has(id)).slice(0, 30);
      const extra = extraIds.length
        ? await supabase.from('places').select('id, name, area, lat, lng, google_place_id, bevvy_score').in('id', extraIds)
        : null;
      if (cancelled) return;
      setCafes([...(byName.data ?? []), ...(extra?.data ?? [])]);
      setGoogleCafes(g);
      setDrinks(d.drinks);
      const found = new Map([...(byUsername.data ?? []), ...(byDisplay.data ?? [])].map((p) => [p.id, p]));
      setPeople([...found.values()]);
      setLists((ls.data as unknown as List[] | null) ?? []);
      setEvents((ev.data as unknown as BevvyEvent[] | null) ?? []);
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [q, sessionToken]);

  const remember = () => {
    if (!q) return;
    addRecentSearch(q);
    setRecent(recentSearches());
  };
  const openCafe = (id: string) => {
    remember();
    router.push({ pathname: '/cafe/[id]', params: { id } });
  };
  /** Opens a Google spot's page, adding its ID to Bevvy first. Its name and spot travel along, since Bevvy can't store them. */
  async function openGoogle(p: GooglePlace & { lat?: number; lng?: number }) {
    remember();
    try {
      const id = await placeRowFor({ google_place_id: p.placeId });
      router.push({
        pathname: '/cafe/[id]',
        params: {
          id,
          gname: p.name,
          garea: p.area ?? '',
          ...(p.lat != null && p.lng != null ? { glat: String(p.lat), glng: String(p.lng) } : {}),
        },
      });
    } catch (e) {
      Alert.alert("Couldn't open that spot", e instanceof Error ? e.message : String(e));
    }
  }

  /** "Search here": Google cafes in the circle that fits the visible map. */
  async function searchHere() {
    setGoogleBusy(true);
    try {
      const radius = Math.min(50000, (Math.min(region.latitudeDelta, region.longitudeDelta) * 111000) / 2);
      const found = await searchGoogleNearby(region.latitude, region.longitude, radius);
      setGooglePins(found);
      setAnchor(region);
      if (found.length === 0) Alert.alert('No cafes found here', 'Try moving or zooming out the map.');
    } catch (e) {
      Alert.alert('Google search failed', e instanceof Error ? e.message : String(e));
    }
    setGoogleBusy(false);
  }

  const at = (s: Spot) => (s.lat != null && s.lng != null ? { latitude: s.lat, longitude: s.lng } : null);

  const chip = (key: string, label: string, on: boolean, onPress: () => void) => (
    <Pressable key={key} onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }}>
      {on ? (
        <View style={[styles.chip, { backgroundColor: theme.primary }]}>
          <ThemedText type="small" style={{ opacity: 1, color: theme.onPrimary }}>
            {label}
          </ThemedText>
        </View>
      ) : (
        <Surface style={styles.chip}>
          <ThemedText type="small" style={{ opacity: 1 }}>
            {label}
          </ThemedText>
        </Surface>
      )}
    </Pressable>
  );

  const toggle = (
    <Segmented
      label="Map or Search"
      carryOver="explore-mode"
      glass
      hug
      options={[
        { value: 'map', label: 'Map' },
        { value: 'search', label: 'Search' },
      ]}
      value={mode}
      onChange={(v) => v && setMode(v)}
    />
  );

  // "Open" / "Closed" from Google's hours (testing only); nothing when Google doesn't know.
  const openText = (open: boolean | null | undefined) =>
    open == null ? null : (
      <ThemedText type="small" style={{ opacity: 1, fontWeight: '600', color: open ? theme.drink.matcha : theme.text + '99' }}>
        {open ? 'Open' : 'Closed'}
      </ThemedText>
    );

  /** A cafe row: drink-colored square, name, area · distance · matching drink, rating. */
  const cafeRow = (s: Spot, i: number) => {
    const st = stats.get(s.id);
    const where = at(s);
    const match = q ? [...(st?.drinks.keys() ?? [])].find((d) => d.toLowerCase().includes(q.toLowerCase())) : null;
    const rating = blendedRating(st, gRatings.get(s.id), s.bevvy_score);
    const line = [
      s.area?.split(',')[0],
      where && kmText(distanceKm(center, where)),
      match?.toLowerCase(),
      st && `${st.sips} sips`,
      rating?.google && 'with Google rating',
      rating?.pick && 'Bevvy pick',
    ]
      .filter(Boolean)
      .join(' · ');
    return (
      <Pressable
        key={s.id}
        onPress={() => openCafe(s.id)}
        accessibilityRole="button"
        style={[styles.listRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.text + '22' }]}>
        {/* The newest photo here; without one, a cup tinted by its most-logged drink. */}
        <View style={[styles.square, { backgroundColor: theme.bg }]}>
          {st?.photo ? (
            <Image source={{ uri: photoUrl(st.photo) }} style={styles.thumb} contentFit="cover" />
          ) : (
            <SymbolView
              name={{ ios: 'cup.and.saucer.fill', android: 'local_cafe' }}
              size={22}
              tintColor={st?.topType ? drinkColor(theme, st.topType) : theme.text + '55'}
            />
          )}
        </View>
        <View style={styles.flex}>
          <ThemedText style={{ fontWeight: '600' }} numberOfLines={1}>
            {s.name}
          </ThemedText>
          <ThemedText type="small" numberOfLines={2}>
            {line}
          </ThemedText>
          {mode === 'map' && openText(googleOpenNow(s.id))}
        </View>
        {rating && <ThemedText style={{ fontWeight: '600' }}>★ {rating.avg.toFixed(1)}</ThemedText>}
        <Chevron />
      </Pressable>
    );
  };

  // A spot matches a pill if someone logged that drink there, or Bevvy listed it on the curated menu (places.serves).
  // A city from Browse by city keeps only its spots, until you clear its pill.
  const shown = pins.filter(
    (p) => (!drink || stats.get(p.id)?.types.has(drink) || p.serves?.includes(drink)) && (!cityPick || cityOf(p) === cityPick),
  );
  // "Nearby": spots inside the visible map, nearest to its middle first.
  const nearby = shown
    .filter(
      (p) =>
        Math.abs((p.lat ?? 999) - region.latitude) < region.latitudeDelta / 2 &&
        Math.abs((p.lng ?? 999) - region.longitude) < region.longitudeDelta / 2,
    )
    .sort((a, b) => distanceKm(center, at(a) ?? center) - distanceKm(center, at(b) ?? center));

  // Spots on screen with fewer than BEVVY_TRUSTED_AT sips borrow Google's stars (testing only, see googleRatings).
  // On the map every Nearby row is asked, for "Open" too.
  // In Search, spots with a starting score don't need Google's stars, so they aren't asked.
  const thin =
    mode === 'map' ? nearby.slice(0, 20) : cafes.filter((c) => c.bevvy_score == null && (stats.get(c.id)?.sips ?? 0) < BEVVY_TRUSTED_AT);
  const loadRatings = useEffectEvent(() => {
    // Merged, so an answer that lands after a newer one doesn't wipe its stars.
    googleRatings(thin).then(
      (m) => setGRatings((old) => new Map([...old, ...m])),
      () => {},
    );
  });
  const thinKey = GOOGLE_SEARCH ? thin.map((c) => c.id).join(',') : '';
  useEffect(() => {
    if (thinKey) loadRatings();
  }, [thinKey]);
  const usedGoogle = thin.some((c) => blendedRating(stats.get(c.id), gRatings.get(c.id), c.bevvy_score)?.google);

  if (mode === 'map') {
    // Moved: the middle shifted by over a quarter of the view, or the zoom changed by half or more.
    const moved =
      !!anchor &&
      (Math.abs(region.latitude - anchor.latitude) > anchor.latitudeDelta / 4 ||
        Math.abs(region.longitude - anchor.longitude) > anchor.longitudeDelta / 4 ||
        region.latitudeDelta / anchor.latitudeDelta > 1.5 ||
        anchor.latitudeDelta / region.latitudeDelta > 1.5);
    // Google doesn't say which drinks a spot serves or which city it's filed under, so its pins hide while a pill is on.
    const googleShown = drink || cityPick ? [] : googlePins;
    const googleNearby = googleShown.filter(
      (p) => Math.abs(p.lat - region.latitude) < region.latitudeDelta / 2 && Math.abs(p.lng - region.longitude) < region.longitudeDelta / 2,
    );
    const googleRow = (p: GooglePin, i: number) => (
      <Pressable
        key={`g-${p.placeId}`}
        onPress={() => openGoogle(p)}
        accessibilityRole="button"
        style={[
          styles.listRow,
          (i > 0 || (i === 0 && nearby.length > 0)) && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.text + '22' },
        ]}>
        <View style={[styles.square, { backgroundColor: theme.bg }]}>
          <SymbolView name={{ ios: 'mappin', android: 'place' }} size={20} tintColor={theme.text + '55'} />
        </View>
        <View style={styles.flex}>
          <ThemedText style={{ fontWeight: '600' }} numberOfLines={1}>
            {p.name}
          </ThemedText>
          <ThemedText type="small" numberOfLines={1}>
            {[p.area, kmText(distanceKm(center, { latitude: p.lat, longitude: p.lng }))].filter(Boolean).join(' · ')}
          </ThemedText>
          {openText(p.openNow)}
        </View>
        {p.rating != null && <ThemedText style={{ fontWeight: '600' }}>★ {p.rating.toFixed(1)}</ThemedText>}
        <Chevron />
      </Pressable>
    );
    const total = nearby.length + googleNearby.length;
    // Pins only for spots you can see: anywhere on the map (pills included), nearest 60 (hundreds of pins lag the phone).
    // shortcut: pins appear when a pan ends, not during it; fine at Bevvy's size.
    const pinned = nearby.slice(0, 60);
    if (picked && 'spot' in picked && !pinned.some((p) => p.id === picked.spot.id)) pinned.push(picked.spot); // keep the tapped pin

    return (
      <View style={styles.flex}>
        <MapView
          ref={map}
          onLayout={(e) => {
            box.current.w = e.nativeEvent.layout.width;
            box.current.h = e.nativeEvent.layout.height;
          }}
          style={styles.flex}
          initialRegion={region} // opens where you left it, or on a city picked in Search
          showsUserLocation
          onPress={(e) => {
            if (e.nativeEvent.action !== 'marker-press') setPicked(null); // Android also reports pin taps here
          }}
          onRegionChangeComplete={(r) => {
            setRegion(r);
            setAnchor((a) => a ?? r); // the first place the map settles counts as "not moved"
          }}
          // Keeps the map's own compass (the rotate-back button) just under the pills; the map already adds the status bar.
          mapPadding={{ top: Math.max(0, controlsBottom - insets.top), right: 0, bottom: 0, left: 0 }}>
          {googleShown.map((p) => (
            <Marker
              key={`g-${p.placeId}-${p.rating}`}
              coordinate={{ latitude: p.lat, longitude: p.lng }}
              {...pinAnchor()}
              accessibilityLabel={p.name}
              onPress={() => setPicked({ google: p })}>
              <MapPin color={theme.star} label={initials(p.name)} badge={p.rating != null ? `★${p.rating.toFixed(1)}` : undefined} />
            </Marker>
          ))}
          {pinned.map((p) => {
            const st = stats.get(p.id);
            // Initials in the pin tell spots apart; the rating rides on its corner (Google's stars blended in for
            // spots with few sips, like the rows).
            const rating = blendedRating(st, gRatings.get(p.id), p.bevvy_score)?.avg.toFixed(1);
            // A drink pill paints every pin that drink's color; All paints them one brand color.
            return (
              <Marker
                key={`${p.id}-${drink ?? 'all'}-${rating}`} // iOS redraws a custom pin only when its key changes
                coordinate={{ latitude: p.lat as number, longitude: p.lng as number }}
                {...pinAnchor()}
                accessibilityLabel={p.name ?? undefined}
                onPress={() => setPicked({ spot: p })}>
                <MapPin color={drink ? drinkColor(theme, drink) : theme.pink} label={initials(p.name)} badge={rating && `★${rating}`} />
              </Marker>
            );
          })}
        </MapView>

        <View style={[styles.floating, { top: insets.top + 8 }]}>
          <View style={[styles.topRow, { paddingHorizontal: FLOAT_INSET }]}>
            {toggle}
            <Pressable onPress={() => setMode('search')} accessibilityRole="search" style={styles.flex}>
              <Surface style={styles.fakeInput}>
                <SymbolView name={{ ios: 'magnifyingglass', android: 'search' }} size={20} tintColor={theme.text} />
                <ThemedText style={[styles.inputText, { color: theme.text + '66' }]}>Find a cafe</ThemedText>
              </Surface>
            </Pressable>
            <Pressable onPress={flyToMe} accessibilityRole="button" accessibilityLabel="Show where I am">
              <Surface style={styles.locate}>
                <SymbolView name={{ ios: 'location.fill', android: 'my_location' }} size={20} tintColor={theme.text} />
              </Surface>
            </Pressable>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
            // The controls end at the chips. "Search here" comes and goes below them, so it must not count,
            // or your dot and the compass would shift every time it shows.
            onLayout={(e) => setControlsBottom(insets.top + 8 + e.nativeEvent.layout.y + e.nativeEvent.layout.height)}>
            {cityPick && chip('city', `${cityPick}  ✕`, true, () => setCityPick(null))}
            {chip('all', 'All', !drink, () => setDrink(null))}
            {[...drinkChips, ...FLAVOR_PILLS].map((d) =>
              chip(d.value, d.label, drink === d.value, () => setDrink(drink === d.value ? null : d.value)),
            )}
          </ScrollView>
          {GOOGLE_SEARCH && moved && (
            <Pressable onPress={searchHere} disabled={googleBusy} accessibilityRole="button" style={styles.searchHere}>
              <Surface style={styles.searchHerePill}>
                <ThemedText type="small" style={{ opacity: 1, fontWeight: '600' }}>
                  {googleBusy ? 'Searching…' : 'Search here'}
                </ThemedText>
              </Surface>
            </Pressable>
          )}
        </View>

        {picked ? (
          <Animated.View
            key={'spot' in picked ? picked.spot.id : picked.google.placeId}
            entering={FadeIn.duration(180)}
            style={[styles.pickedWrap, { bottom: insets.bottom + 10 }]}>
            <Surface style={styles.picked}>
              {'spot' in picked ? cafeRow(picked.spot, 0) : googleRow(picked.google, -1)}
              {'google' in picked && <GoogleAttribution />}
            </Surface>
          </Animated.View>
        ) : locationOff && !cityChosen ? (
          <Surface style={[styles.sheet, styles.offSheet, { bottom: insets.bottom + 10 }]}>
            <View style={[styles.offIcon, { backgroundColor: theme.text + '14' }]}>
              <SymbolView name={{ ios: 'mappin.and.ellipse', android: 'location_off' }} size={22} tintColor={theme.star} />
            </View>
            <ThemedText style={[styles.sheetTitle, styles.center]}>Location is off</ThemedText>
            <ThemedText type="small" style={styles.center}>
              Turn it on to see cafes near you. You can also pick a city and keep exploring.
            </ThemedText>
            {city !== null && (
              <TextInput
                style={[styles.cityInput, { backgroundColor: theme.paper, color: theme.text }]}
                value={city}
                onChangeText={setCity}
                onSubmitEditing={goToCity}
                placeholder="e.g. Makati"
                placeholderTextColor={theme.text + '66'}
                returnKeyType="go"
                autoFocus
                accessibilityLabel="City"
              />
            )}
            {cityError && (
              <ThemedText type="small" style={{ color: theme.error, opacity: 1 }}>
                {cityError}
              </ThemedText>
            )}
            {city === null ? (
              <>
                <Pressable
                  onPress={() => Linking.openSettings()}
                  accessibilityRole="button"
                  style={[styles.offButton, { backgroundColor: theme.primary }]}>
                  <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>Open Settings</ThemedText>
                </Pressable>
                <Pressable
                  onPress={() => setCity(homeCity ?? '')}
                  accessibilityRole="button"
                  style={[styles.offButton, { backgroundColor: theme.paper }]}>
                  <ThemedText style={{ fontWeight: '600' }}>Choose a city</ThemedText>
                </Pressable>
              </>
            ) : (
              <Pressable onPress={goToCity} accessibilityRole="button" style={[styles.offButton, { backgroundColor: theme.primary }]}>
                <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>Go</ThemedText>
              </Pressable>
            )}
          </Surface>
        ) : (
          <Surface
            style={[styles.sheet, { bottom: insets.bottom + 10 }]}
            onLayout={(e) => {
              box.current.sheetBottom = e.nativeEvent.layout.y + e.nativeEvent.layout.height;
            }}>
            <ThemedText style={styles.sheetTitle}>
              Nearby · {total} {total === 1 ? 'spot' : 'spots'}
            </ThemedText>
            {total === 0 ? (
              <ThemedText type="small">No spots here{drink ? ' for this drink' : ''}. Move the map to look around.</ThemedText>
            ) : (
              <ScrollView style={{ maxHeight: 200 }}>
                {nearby.slice(0, 20).map(cafeRow)}
                {googleNearby.map(googleRow)}
                {(googleNearby.length > 0 || usedGoogle) && <GoogleAttribution />}
              </ScrollView>
            )}
          </Surface>
        )}
      </View>
    );
  }

  // Browse by city: nearest to you first (or to the map's middle when location is off).
  // Each spot counts toward its nearest city, if it's within 8 km of one.
  const from = here ?? center;
  const cities = [...MANILA_CITIES].sort((a, b) => distanceKm(from, a) - distanceKm(from, b));
  const spotCount = new Map<string, number>();
  for (const p of pins) {
    const name = cityOf(p);
    if (name) spotCount.set(name, (spotCount.get(name) ?? 0) + 1);
  }
  // Shows only that city's spots, framed to fit them all (or its center when it has none yet).
  const openCity = (c: (typeof MANILA_CITIES)[number]) => {
    const mine = pins.filter((p) => cityOf(p) === c.name);
    const lats = mine.map((p) => p.lat as number);
    const lngs = mine.map((p) => p.lng as number);
    setRegion(
      mine.length
        ? {
            latitude: (Math.min(...lats) + Math.max(...lats)) / 2,
            longitude: (Math.min(...lngs) + Math.max(...lngs)) / 2,
            latitudeDelta: Math.max(0.02, (Math.max(...lats) - Math.min(...lats)) * 1.4),
            longitudeDelta: Math.max(0.02, (Math.max(...lngs) - Math.min(...lngs)) * 1.4),
          }
        : { latitude: c.latitude, longitude: c.longitude, latitudeDelta: 0.06, longitudeDelta: 0.06 },
    );
    setCityPick(c.name);
    setPicked(null);
    setMode('map');
  };

  const count = { cafes: cafes.length, drinks: drinks.length, people: people.length, lists: lists.length, events: events.length };
  const nothing = q && googleCafes.length + cafes.length + drinks.length + people.length + lists.length + events.length === 0;
  const section = (key: Exclude<Tab, 'all'>, title: string, rows: ReactNode[]) =>
    (tab === 'all' || tab === key) &&
    rows.length > 0 && (
      <View key={key} style={styles.gap}>
        <ThemedText type="small" style={styles.section}>
          {tab === 'all' ? title : `${rows.length} ${title}`}
        </ThemedText>
        <Surface style={styles.card}>
          {tab === 'all' ? rows.slice(0, 3) : rows}
          {tab === 'all' && rows.length > 3 && (
            <Pressable onPress={() => setTab(key)} accessibilityRole="button" style={styles.seeAll}>
              <ThemedText type="small" style={{ color: theme.star, opacity: 1, fontWeight: '600' }}>
                See all {count[key]} {title.toLowerCase()}
              </ThemedText>
            </Pressable>
          )}
        </Surface>
      </View>
    );

  return (
    <ThemedView style={styles.flex}>
      <ScrollView contentContainerStyle={[styles.container, { paddingTop: insets.top + 8 }]} keyboardShouldPersistTaps="handled">
        {/* Same spacing as the map's floating controls, so the switch and chips don't jump when you swap modes. */}
        <View style={styles.header}>
          <View style={styles.topRow}>
            {toggle}
            <Surface style={[styles.fakeInput, styles.flex]}>
              <SymbolView name={{ ios: 'magnifyingglass', android: 'search' }} size={20} tintColor={theme.text} />
              <TextInput
                style={[styles.input, { color: theme.text }]}
                value={query}
                onChangeText={setQuery}
                onSubmitEditing={remember}
                returnKeyType="search"
                placeholder='Try "ube latte"'
                placeholderTextColor={theme.text + '66'}
                autoCorrect={false}
                autoFocus
                clearButtonMode="while-editing"
                accessibilityLabel="Search cafes, drinks and people"
              />
            </Surface>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.chipsPad}>
            {TABS.map((t) => chip(t.value, t.label, tab === t.value, () => setTab(t.value)))}
          </ScrollView>
        </View>

        {!q && soon.length > 0 && (tab === 'all' || tab === 'events') && (
          <View style={styles.gap}>
            <View style={styles.headingRow}>
              <ThemedText style={styles.heading}>Happening soon</ThemedText>
              <Pressable onPress={() => router.push('/events')} accessibilityRole="button" hitSlop={8}>
                <ThemedText type="small" style={{ color: theme.star, opacity: 1 }}>
                  See all
                </ThemedText>
              </Pressable>
            </View>
            <Surface style={styles.card}>
              {soon.map((e) => (
                <EventRow key={e.id} event={e} />
              ))}
            </Surface>
          </View>
        )}

        {!q &&
          (recent.length ? (
            <View style={styles.gap}>
              <View style={styles.headingRow}>
                <ThemedText style={styles.heading}>Recent</ThemedText>
                <Pressable
                  onPress={() => {
                    clearRecentSearches();
                    setRecent([]);
                  }}
                  accessibilityRole="button"
                  hitSlop={8}>
                  <ThemedText type="small" style={{ color: theme.star, opacity: 1 }}>
                    Clear
                  </ThemedText>
                </Pressable>
              </View>
              {recent.map((r) => (
                <Pressable key={r} onPress={() => setQuery(r)} accessibilityRole="button" style={styles.recent}>
                  <SymbolView name={{ ios: 'magnifyingglass', android: 'search' }} size={18} tintColor={theme.text + '99'} />
                  <ThemedText style={styles.flex} numberOfLines={1}>
                    {r}
                  </ThemedText>
                </Pressable>
              ))}
            </View>
          ) : (
            <ThemedText type="small">Search spots, drinks, people and events on Bevvy.</ThemedText>
          ))}

        {!q && tab === 'all' && (
          <View style={styles.gap}>
            <View style={styles.headingRow}>
              <ThemedText style={styles.heading}>Browse by city</ThemedText>
              <Pressable onPress={() => setAllCities(!allCities)} accessibilityRole="button" hitSlop={8}>
                <ThemedText type="small" style={{ color: theme.star, opacity: 1 }}>
                  {allCities ? 'Show less' : 'See all'}
                </ThemedText>
              </Pressable>
            </View>
            <View style={styles.cityGrid}>
              {(allCities ? cities : cities.slice(0, 6)).map((c) => {
                const n = spotCount.get(c.name) ?? 0;
                return (
                  <Pressable
                    key={c.name}
                    onPress={() => openCity(c)}
                    accessibilityRole="button"
                    accessibilityLabel={`${c.name}, ${spotsText(n)}`}
                    style={[
                      styles.cityTile,
                      tileFill(cityColor(c.name, theme === dark)), // its own color, the same however the list is sorted
                    ]}>
                    <ThemedText style={[styles.cityName, { color: theme.onDrink }]} numberOfLines={1}>
                      {c.name}
                    </ThemedText>
                    <ThemedText type="small" style={{ color: theme.onDrink, opacity: 0.9 }}>
                      {spotsText(n)}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {nothing && (
          <View style={styles.empty}>
            <View style={[styles.emptyIcon, { backgroundColor: theme.text + '12' }]}>
              <ThemedText style={{ fontSize: 26, lineHeight: 30, color: theme.star, opacity: 1 }}>⌕</ThemedText>
            </View>
            <ThemedText style={styles.emptyTitle}>No results for “{q}”</ThemedText>
            <ThemedText type="small" style={styles.center}>
              Check the spelling or try a cafe, drink or @username.
            </ThemedText>
          </View>
        )}
        {/* Also under results, since the cafe someone wants may simply not be on Bevvy yet. */}
        {q && (
          <Surface style={styles.suggestCard}>
            <ThemedText style={{ fontWeight: '700' }}>Can&apos;t find a cafe?</ThemedText>
            <ThemedText type="small">Suggest it and we&apos;ll add it to the map.</ThemedText>
            <Pressable
              onPress={() => router.push({ pathname: '/suggest', params: { name: q } })}
              accessibilityRole="button"
              style={[styles.suggestButton, { backgroundColor: theme.primary }]}>
              <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>Suggest a new spot</ThemedText>
            </Pressable>
          </Surface>
        )}

        {/* Google first while testing it (GOOGLE_SEARCH). */}
        {q && GOOGLE_SEARCH && googleCafes.length > 0 && (tab === 'all' || tab === 'cafes') && (
          <View style={styles.gap}>
            <ThemedText type="small" style={styles.section}>
              Google Maps
            </ThemedText>
            <Surface style={styles.card}>
              {googleCafes.map((p, i) => (
                <Pressable
                  key={p.placeId}
                  onPress={() => openGoogle(p)}
                  accessibilityRole="button"
                  style={[styles.listRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.text + '22' }]}>
                  <View style={[styles.square, { backgroundColor: theme.bg }]}>
                    <SymbolView name={{ ios: 'mappin', android: 'place' }} size={20} tintColor={theme.text + '55'} />
                  </View>
                  <View style={styles.flex}>
                    <ThemedText style={{ fontWeight: '600' }} numberOfLines={1}>
                      {p.name}
                    </ThemedText>
                    {p.area && (
                      <ThemedText type="small" numberOfLines={1}>
                        {p.area}
                      </ThemedText>
                    )}
                  </View>
                  <Chevron />
                </Pressable>
              ))}
              <GoogleAttribution />
            </Surface>
          </View>
        )}

        {q &&
          !nothing && [
            section('cafes', 'Spots', cafes.map(cafeRow)),
            usedGoogle && (tab === 'all' || tab === 'cafes') && <GoogleAttribution key="google" />,
            section(
              'events',
              'Events',
              events.map((e) => <EventRow key={e.id} event={e} />),
            ),
            section(
              'drinks',
              'Drinks',
              drinks.map((d, i) => (
                <Pressable
                  key={d.name}
                  onPress={() => {
                    remember();
                    router.push({ pathname: '/drink/[name]', params: { name: d.name } });
                  }}
                  accessibilityRole="button"
                  accessibilityHint="Opens the drink's page"
                  style={[styles.listRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.text + '22' }]}>
                  <View style={styles.flex}>
                    <ThemedText style={{ fontWeight: '600' }}>{d.name}</ThemedText>
                    <ThemedText type="small">
                      {d.cafes} {d.cafes === 1 ? 'cafe' : 'cafes'} · {d.sips} {d.sips === 1 ? 'sip' : 'sips'}
                    </ThemedText>
                  </View>
                  <ThemedText style={{ fontWeight: '600' }}>★ {d.avg.toFixed(1)}</ThemedText>
                </Pressable>
              )),
            ),
            section(
              'people',
              'People',
              people.map((p, i) => (
                <Pressable
                  key={p.id}
                  onPress={() => {
                    remember();
                    router.push({ pathname: '/user/[id]', params: { id: p.id } });
                  }}
                  accessibilityRole="button"
                  style={[styles.listRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.text + '22' }]}>
                  <Avatar name={p.display_name || p.username || ''} size={40} userId={p.id} />
                  <View style={styles.flex}>
                    <ThemedText style={{ fontWeight: '600' }}>{p.display_name || p.username}</ThemedText>
                    <ThemedText type="small">@{p.username}</ThemedText>
                  </View>
                  {p.id !== userId && (
                    <FollowButton
                      targetId={p.id}
                      following={following.has(p.id)}
                      onChange={(on) =>
                        setFollowing((prev) => {
                          const next = new Set(prev);
                          if (on) next.add(p.id);
                          else next.delete(p.id);
                          return next;
                        })
                      }
                    />
                  )}
                </Pressable>
              )),
            ),
            section(
              'lists',
              'Lists',
              lists.map((l, i) => (
                <Pressable
                  key={l.id}
                  onPress={() => {
                    remember();
                    router.push({ pathname: '/list/[id]', params: { id: l.id } });
                  }}
                  accessibilityRole="button"
                  style={[styles.listRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.text + '22' }]}>
                  <ListMosaic placeIds={spotsOf(l).map((p) => p.id)} style={styles.square} radius={12} />
                  <View style={styles.flex}>
                    <ThemedText style={{ fontWeight: '600' }} numberOfLines={1}>
                      {l.name}
                    </ThemedText>
                    <ThemedText type="small" numberOfLines={1}>
                      {spotsText(l.list_spots.length)} · by {l.profiles?.display_name || l.profiles?.username}
                    </ThemedText>
                  </View>
                  <Chevron />
                </Pressable>
              )),
            ),
          ]}
      </ScrollView>
    </ThemedView>
  );
}

// The Nearby card at its tallest: padding, title, gap, the 200pt list, padding.
const START_SPOTS = 10;
const START_DELTA = 0.02; // the widest opening zoom, about 2 km across
const MIN_DELTA = 0.005; // closer than this, streets fill the screen

/** The zoom that fits your START_SPOTS nearest spots, with room around them; START_DELTA if they're farther. */
function startDelta(me: { latitude: number; longitude: number }, spots: { lat: number | null; lng: number | null }[]) {
  // How far each spot sits from you along the screen's longer side of the box, nearest first.
  const reach = spots
    .filter((p) => p.lat != null && p.lng != null)
    .map((p) => Math.max(Math.abs(p.lat! - me.latitude), Math.abs(p.lng! - me.longitude)))
    .sort((a, b) => a - b);
  if (reach.length < START_SPOTS) return START_DELTA;
  return Math.min(START_DELTA, Math.max(MIN_DELTA, reach[START_SPOTS - 1] * 2.4)); // 2.4: both sides, plus a margin
}

const NEARBY_FULL_HEIGHT = 16 + 26 + 6 + 200 + 16;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { gap: 8 },
  center: { textAlign: 'center' },
  container: { gap: 14, padding: 20, paddingBottom: 140 },
  floating: { position: 'absolute', left: 0, right: 0, gap: 10 },
  header: { gap: 10 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  locate: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  // The map's "Find a cafe" button and Search's real box: same height, icon and text size.
  fakeInput: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 16, borderRadius: 22 },
  inputText: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 20 },
  input: { flex: 1, height: 44, fontFamily: fonts.sans, fontSize: 16, padding: 0 },
  chips: { gap: 8, paddingHorizontal: 20 },
  bleed: { marginHorizontal: -20 },
  chipsPad: { gap: 8, paddingHorizontal: 20 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 18 },
  sheet: { position: 'absolute', left: FLOAT_INSET, right: FLOAT_INSET, borderRadius: 24, padding: 16, gap: 6 },
  pickedWrap: { position: 'absolute', left: FLOAT_INSET, right: FLOAT_INSET },
  picked: { borderRadius: 24, paddingHorizontal: 14, paddingVertical: 6 },
  sheetTitle: { fontFamily: fonts.serif, fontSize: 20, fontWeight: '600' },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  square: { width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  thumb: { width: '100%', height: '100%' },
  section: { textTransform: 'uppercase', letterSpacing: 1, fontSize: 12 },
  card: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 4 },
  seeAll: { alignItems: 'center', paddingVertical: 12 },
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heading: { fontFamily: fonts.serif, fontSize: 22, fontWeight: '600' },
  recent: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  searchHere: { alignSelf: 'center' },
  searchHerePill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 18 },
  suggestCard: { borderRadius: 20, padding: 14, gap: 4 },
  suggestButton: { marginTop: 10, minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' }, // card radius 20 is wider than its 14 padding, so the pill stays round
  empty: { alignItems: 'center', gap: 8, paddingTop: 40, paddingBottom: 12, paddingHorizontal: 12 },
  emptyIcon: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  emptyTitle: { fontFamily: fonts.serif, fontSize: 24, lineHeight: 30, fontWeight: '700', textAlign: 'center' },
  cityGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cityTile: { width: '48.4%', height: 84, borderRadius: 18, padding: 12, justifyContent: 'flex-end', overflow: 'hidden' },
  cityName: { fontFamily: fonts.serif, fontSize: 18, lineHeight: 23, fontWeight: '700' },
  offSheet: { alignItems: 'stretch', gap: 10 },
  offIcon: { alignSelf: 'center', width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  offButton: { minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  cityInput: { fontFamily: fonts.sans, fontSize: 17, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14 },
});
