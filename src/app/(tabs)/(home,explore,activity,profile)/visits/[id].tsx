import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import MapView, { Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable } from '@/components/pressable';
import { BackHeader } from '@/components/back-header';
import { MapPin, pinAnchor } from '@/components/map-pin';
import { drinkColor, tileFill } from '@/components/sip-card';
import { PAGE_SIZE, passportItems, StampGrid } from '@/components/stamp-grid';
import { Surface } from '@/components/surface';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { SkeletonRows } from '@/components/skeleton';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useProfile } from '@/hooks/use-profile';
import { photoUrl } from '@/lib/photos';
import { supabase } from '@/lib/supabase';
import { cityOf, loadVisits, stampsFrom, stickersFrom, type Visit } from '@/lib/visits';
import { FLOAT_INSET, fonts, useTheme } from '@/theme';

type Tab = 'history' | 'map' | 'passport';
const MANILA = { latitude: 14.5995, longitude: 120.9842, latitudeDelta: 0.2, longitudeDelta: 0.2 };
const mono = Platform.select({ ios: 'Menlo', default: 'monospace' });

const monthOf = (day: string) =>
  new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

// shortcut: no Receipts tab (needs receipt scan, plan step 26) or stamp detail sheet.
export default function VisitsScreen() {
  const { id, tab: startTab } = useLocalSearchParams<{ id: string; tab?: Tab }>();
  const { userId } = useProfile();
  const isMe = id === userId; // only your own passport and receipts can be shared
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [pageWidth, setPageWidth] = useState(0);
  const [page, setPage] = useState(0);
  const [tab, setTab] = useState<Tab>(startTab === 'passport' || startTab === 'map' ? startTab : 'history');
  const [visits, setVisits] = useState<Visit[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scheme = useColorScheme();
  const map = useRef<MapView>(null);
  const [bandHeight, setBandHeight] = useState(0);
  const [cardHeight, setCardHeight] = useState(0);
  const [focused, setFocused] = useState<string | null>(null);
  const [mapHidden, setMapHidden] = useState(false); // they turned off "Show my sips on the map"

  useEffect(() => {
    if (isMe) return;
    supabase
      .from('profiles')
      .select('hidden_sections')
      .eq('id', id)
      .maybeSingle()
      .then(({ data }) => {
        const hide = ((data?.hidden_sections as string[] | undefined) ?? []).includes('visits_map');
        setMapHidden(hide);
        if (hide) setTab((t) => (t === 'map' ? 'history' : t));
      });
  }, [id, isMe]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      loadVisits(id).then((v) => {
        if (cancelled) return;
        setVisits(v.visits);
        setError(v.error);
      });
      return () => {
        cancelled = true;
      };
    }, [id]),
  );

  const Band = tab === 'map' ? Surface : View;
  const stamps = stampsFrom(visits ?? []);
  const stickers = stickersFrom(visits ?? []);
  const items = passportItems(stamps, stickers);
  const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));

  const segment = (value: Tab, label: string) => (
    <Pressable
      key={value}
      onPress={() => setTab(value)}
      accessibilityRole="tab"
      accessibilityState={{ selected: tab === value }}
      accessibilityLabel={label}>
      {tab === value ? (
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

  // History: newest first, one card per month.
  const months: [string, Visit[]][] = [];
  for (const v of visits ?? []) {
    const m = monthOf(v.sipped_on);
    if (months.at(-1)?.[0] !== m) months.push([m, []]);
    months.at(-1)![1].push(v);
  }

  const pinned = stamps.filter((s) => s.place.lat != null && s.place.lng != null);
  const mapCities = new Set(stamps.map((s) => cityOf(s.place.area)).filter(Boolean)).size;
  // Newest visits first in the carousel.
  const recentStamps = [...stamps].sort((a, b) => b.latest.sipped_on.localeCompare(a.latest.sipped_on));
  // Fit the pins in the open space between the pill row and the "Your map" card. mapPadding already covers the
  // header below the status bar, so the top only adds the status bar; the card floats insets.bottom + 10 up.
  const padding = { top: insets.top + 24, right: 32, bottom: insets.bottom + 10 + cardHeight + 24, left: 32 };

  /** Zoom so every cafe you've been to fits between the header and the card. */
  function fitAll(animated = false) {
    // A small box around each pin, so a single spot still frames nicely instead of zooming all the way in.
    const coords = pinned.flatMap((s) => [
      { latitude: (s.place.lat as number) - 0.004, longitude: (s.place.lng as number) - 0.004 },
      { latitude: (s.place.lat as number) + 0.004, longitude: (s.place.lng as number) + 0.004 },
    ]);
    if (coords.length) map.current?.fitToCoordinates(coords, { edgePadding: padding, animated });
    setFocused(null);
  }

  /** First tap flies to the cafe; a second tap on the same one opens it. */
  function focus(s: (typeof stamps)[number]) {
    if (focused === s.place.id || s.place.lat == null || s.place.lng == null) {
      router.push({ pathname: '/cafe/[id]', params: { id: s.place.id } });
      return;
    }
    setFocused(s.place.id);
    map.current?.animateToRegion({ latitude: s.place.lat, longitude: s.place.lng, latitudeDelta: 0.012, longitudeDelta: 0.012 }, 450);
  }

  return (
    <ThemedView style={styles.flex}>
      {/* The map fills the screen behind the header; the buttons float on it as glass. */}
      {tab === 'map' && (
        <MapView
          // Remount once visits and the card size are known, so it opens already framed on your spots.
          key={`${visits ? 'ready' : 'loading'}-${cardHeight > 0}`}
          ref={map}
          style={StyleSheet.absoluteFill}
          initialRegion={MANILA}
          mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
          userInterfaceStyle={scheme === 'dark' ? 'dark' : 'light'}
          showsPointsOfInterests={false}
          // Puts the compass just under the header; iOS adds the status bar itself.
          mapPadding={{ top: Math.max(0, bandHeight - insets.top), right: 0, bottom: 0, left: 0 }}
          onMapReady={() => fitAll()}>
          {pinned.map((s) => (
            <Marker
              key={s.place.id}
              coordinate={{ latitude: s.place.lat as number, longitude: s.place.lng as number }}
              title={s.place.name ?? undefined}
              description={`${s.count} ${s.count === 1 ? 'visit' : 'visits'}`}
              {...pinAnchor(focused === s.place.id ? 42 : 34)}
              onCalloutPress={() => router.push({ pathname: '/cafe/[id]', params: { id: s.place.id } })}>
              <MapPin color={drinkColor(theme, s.latest.drink_type)} count={s.count} size={focused === s.place.id ? 42 : 34} />
            </Marker>
          ))}
        </MapView>
      )}
      {/* On the map the header sits on a glass band so it stays readable without hiding the map. */}
      <View onLayout={(e) => setBandHeight(e.nativeEvent.layout.height)}>
        <Band style={tab === 'map' && styles.glassBand}>
          <BackHeader title="Visits" />
          <View style={styles.tabs} accessibilityRole="tablist">
            {segment('history', 'History')}
            {!mapHidden && segment('map', 'Map')}
            {segment('passport', 'Passport')}
            {tab === 'map' && pinned.length > 0 && (
              // Back to the starting view with every spot in frame.
              <Pressable
                onPress={() => fitAll(true)}
                accessibilityRole="button"
                accessibilityLabel="Show all my spots"
                style={styles.pushRight}>
                <Surface style={[styles.chip, styles.iconChip]}>
                  <SymbolView
                    name={{ ios: 'arrow.up.left.and.arrow.down.right', android: 'zoom_out_map' }}
                    size={14}
                    tintColor={theme.text}
                  />
                  <ThemedText type="small" style={{ opacity: 1 }}>
                    All spots
                  </ThemedText>
                </Surface>
              </Pressable>
            )}
          </View>
        </Band>
      </View>
      {error && <ThemedText style={[styles.pad, { color: theme.error }]}>{error}</ThemedText>}

      {tab === 'map' && visits && (
        <Surface style={[styles.mapCard, { bottom: insets.bottom + 10 }]}>
          <View onLayout={(e) => setCardHeight(e.nativeEvent.layout.height + 32)} style={styles.gap}>
            <View style={styles.monthRow}>
              <ThemedText style={styles.cardTitle}>Your map</ThemedText>
              <ThemedText type="small">
                {stamps.length} {stamps.length === 1 ? 'cafe' : 'cafes'} · {mapCities} {mapCities === 1 ? 'city' : 'cities'}
              </ThemedText>
            </View>
            {stamps.length === 0 ? (
              <ThemedText type="small">Log a sip and your cafes show up here.</ThemedText>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carousel}>
                {recentStamps.map((s) => {
                  const on = focused === s.place.id;
                  const photo = s.latest.sip_photos[0];
                  return (
                    <Pressable
                      key={s.place.id}
                      onPress={() => focus(s)}
                      accessibilityRole="button"
                      accessibilityHint={on ? 'Opens the cafe' : 'Shows it on the map'}
                      style={styles.spot}>
                      <View
                        style={[
                          styles.spotImage,
                          { ...tileFill(drinkColor(theme, s.latest.drink_type)), borderColor: on ? theme.text : 'transparent' },
                        ]}>
                        {photo && <Image source={{ uri: photoUrl(photo.path) }} style={StyleSheet.absoluteFill} contentFit="cover" />}
                        <View style={[styles.visitsBadge, { backgroundColor: theme.paper }]}>
                          <ThemedText style={styles.visitsText}>{s.count}x</ThemedText>
                        </View>
                      </View>
                      <ThemedText type="small" style={{ opacity: 1, fontWeight: '600' }} numberOfLines={1}>
                        {s.place.name}
                      </ThemedText>
                      <ThemedText type="small" numberOfLines={1}>
                        {on ? 'Tap to open' : (cityOf(s.place.area) ?? ' ')}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </Surface>
      )}

      {tab === 'map' ? null : (
        <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 40 }]}>
          {visits === null && !error && <SkeletonRows />}
          {visits?.length === 0 && <ThemedText type="small">No visits yet. Log a sip to start your passport.</ThemedText>}

          {tab === 'history' &&
            months.map(([month, list]) => (
              <View key={month} style={styles.gap}>
                <View style={styles.monthRow}>
                  <ThemedText style={styles.heading}>{month}</ThemedText>
                  {isMe && (
                    <Pressable
                      onPress={() => router.push({ pathname: '/share', params: { kind: 'recap', month: list[0].sipped_on.slice(0, 7) } })}
                      accessibilityRole="button"
                      accessibilityLabel={`Share ${month} receipt`}
                      hitSlop={8}>
                      <ThemedText type="small" style={{ color: theme.star, opacity: 1, fontWeight: '600' }}>
                        Share
                      </ThemedText>
                    </Pressable>
                  )}
                </View>
                <View style={[styles.card, { backgroundColor: theme.card }]}>
                  {list.map((v) => (
                    <Pressable
                      key={v.id}
                      onPress={() => router.push({ pathname: '/sip/[id]', params: { id: v.id } })}
                      accessibilityRole="button"
                      style={styles.row}>
                      <View style={[styles.thumb, { ...tileFill(drinkColor(theme, v.drink_type)) }]}>
                        {v.sip_photos[0] && (
                          <Image source={{ uri: photoUrl(v.sip_photos[0].path) }} style={StyleSheet.absoluteFill} contentFit="cover" />
                        )}
                      </View>
                      <View style={styles.flex}>
                        <ThemedText style={{ fontWeight: '600' }} numberOfLines={1}>
                          {v.drink_name}
                        </ThemedText>
                        <ThemedText type="small" numberOfLines={1}>
                          {v.places?.name} · {v.sipped_on}
                        </ThemedText>
                      </View>
                      <ThemedText type="small" style={{ color: theme.star, opacity: 1, fontWeight: '600' }}>
                        ★ {Number(v.taste)}
                      </ThemedText>
                    </Pressable>
                  ))}
                </View>
              </View>
            ))}

          {tab === 'passport' && visits && (
            <>
              <View style={styles.monthRow}>
                <ThemedText style={styles.heading}>Your stamps</ThemedText>
                <ThemedText type="small">
                  {stamps.length} {stamps.length === 1 ? 'cafe' : 'cafes'} · {stickers.length}{' '}
                  {stickers.length === 1 ? 'pop-up' : 'pop-ups'}
                </ThemedText>
              </View>

              {/* The booklet: swipe between pages of 9; tap it to open the full passport. */}
              <View style={[styles.booklet, { backgroundColor: theme.paper, borderColor: theme.text + '18' }]}>
                <View style={[styles.bookletInner, { borderColor: theme.text + '14' }]}>
                  <View style={styles.bookletHead}>
                    <ThemedText style={[styles.logo, { color: theme.pink }]}>bevvy</ThemedText>
                    <ThemedText type="small" style={[styles.caps, { fontFamily: mono }]} numberOfLines={1}>
                      Passport
                    </ThemedText>
                  </View>
                  <View style={[styles.dashed, { borderColor: theme.text + '33' }]} />
                  <View onLayout={(e) => setPageWidth(e.nativeEvent.layout.width)}>
                    {pageWidth > 0 && (
                      <ScrollView
                        horizontal
                        pagingEnabled
                        showsHorizontalScrollIndicator={false}
                        onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / pageWidth))}>
                        {Array.from({ length: pages }, (_, p) => (
                          <StampGrid
                            key={p}
                            items={items.slice(p * PAGE_SIZE, (p + 1) * PAGE_SIZE)}
                            width={pageWidth}
                            offset={p * PAGE_SIZE}
                          />
                        ))}
                      </ScrollView>
                    )}
                  </View>
                  {pages > 1 && (
                    <View style={styles.dots}>
                      {Array.from({ length: pages }, (_, p) => (
                        <View key={p} style={[styles.dot, { backgroundColor: theme.text, opacity: p === page ? 0.9 : 0.2 }]} />
                      ))}
                    </View>
                  )}
                </View>
              </View>
              <ThemedText type="small" style={styles.centerText}>
                Visit a spot to collect its stamp. Pop-ups give limited stickers.
              </ThemedText>

              <Pressable
                onPress={() => router.push({ pathname: '/passport/[id]', params: { id } })}
                accessibilityRole="button"
                style={[styles.shareButton, { backgroundColor: theme.primary }]}>
                <ThemedText style={{ fontWeight: '600', color: theme.onPrimary }}>Open passport</ThemedText>
              </Pressable>
              {isMe && (
                <Pressable
                  onPress={() => router.push({ pathname: '/share', params: { kind: 'passport' } })}
                  accessibilityRole="button"
                  style={[styles.shareButton, { backgroundColor: theme.card }]}>
                  <ThemedText style={{ fontWeight: '600' }}>Share passport</ThemedText>
                </Pressable>
              )}
            </>
          )}
        </ScrollView>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { padding: 20 },
  pushRight: { marginLeft: 'auto' },
  iconChip: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  mapCard: { position: 'absolute', left: FLOAT_INSET, right: FLOAT_INSET, borderRadius: 24, padding: 16 },
  cardTitle: { fontFamily: fonts.serif, fontSize: 20, fontWeight: '600' },
  carousel: { gap: 12 },
  spot: { width: 104, gap: 2 },
  spotImage: { width: 104, height: 78, borderRadius: 14, overflow: 'hidden', borderWidth: 2, marginBottom: 4 },
  visitsBadge: { position: 'absolute', top: 6, right: 6, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 8 },
  visitsText: { fontSize: 11, lineHeight: 14, fontWeight: '800' },
  glassBand: { boxShadow: '0 6px 18px rgba(58, 22, 18, 0.12)' },
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingBottom: 12 },
  chip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 18 },
  container: { gap: 14, padding: 20, paddingTop: 4, paddingBottom: 60 },
  gap: { gap: 8 },
  heading: { fontFamily: fonts.serif, fontSize: 22, fontWeight: '600' },
  card: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  thumb: { width: 48, height: 48, borderRadius: 12, overflow: 'hidden' },
  booklet: { borderWidth: 1, borderRadius: 24, padding: 6, boxShadow: '0 6px 18px rgba(58, 22, 18, 0.12)' },
  bookletInner: { borderWidth: 1, borderRadius: 18, padding: 12, gap: 10 },
  bookletHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  logo: { fontFamily: fonts.serif, fontSize: 22, lineHeight: 28, fontWeight: '700' },
  dashed: { borderTopWidth: 1, borderStyle: 'dashed' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingTop: 2 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  centerText: { textAlign: 'center' },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  shareButton: { minHeight: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  caps: { letterSpacing: 2, textTransform: 'uppercase', fontSize: 11, flexShrink: 1 },
});
