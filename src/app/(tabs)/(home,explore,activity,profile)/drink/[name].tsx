import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { SymbolView } from 'expo-symbols';
import { ScrollView, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable } from '@/components/pressable';
import { ReviewCard } from '@/components/review-card';
import { BackHeader } from '@/components/back-header';
import { drinkColor } from '@/components/sip-card';
import { DRINK_TYPES, MILKS, SERVED } from '@/components/sip-form';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { SkeletonPage } from '@/components/skeleton';
import { useProfile } from '@/hooks/use-profile';
import { distanceKm, kmText, NEAR_KM } from '@/lib/explore';
import { spotColor } from '@/lib/lists';
import { findMe } from '@/lib/location';
import { authorOf, byRelevance, drinksOf, loadDrinkSips, type DrinkSip } from '@/lib/reviews';
import { haptic } from '@/lib/preferences';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

/** A cafe is ranked once it has this many sips of the drink (design p.109). */
const RANKED_AT = 3;
type Filter = 'top' | 'near' | 'friends' | 'tried' | 'not';
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'top', label: 'Top rated' },
  { value: 'near', label: 'Nearby' },
  { value: 'friends', label: 'Friends' },
  { value: 'tried', label: 'Tried' },
  { value: 'not', label: 'Not tried' },
];

type Cafe = {
  id: string;
  name: string | null;
  area: string | null;
  sips: number;
  avg: number;
  price: number | null;
  variant: string;
  friends: string[];
  tried: boolean;
  at: { latitude: number; longitude: number } | null;
};

const pct = (n: number, total: number) => Math.round((n / total) * 100);

export default function DrinkScreen() {
  const insets = useSafeAreaInsets();
  const { name } = useLocalSearchParams<{ name: string }>();
  const theme = useTheme();
  const { userId } = useProfile();
  const [sips, setSips] = useState<DrinkSip[] | null>(null);
  const [following, setFollowing] = useState<Set<string>>(new Set());
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [loads, setLoads] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('top');
  const [me, setMe] = useState<{ latitude: number; longitude: number } | null>(null); // for Nearby
  const [saved, setSaved] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        const r = await loadDrinkSips(name);
        const ids = r.sips.slice(0, 50).map((s) => s.id);
        const [f, l, b] = await Promise.all([
          supabase
            .from('follows')
            .select('followee_id')
            .eq('follower_id', userId ?? ''),
          supabase
            .from('likes')
            .select('sip_id')
            .eq('user_id', userId ?? '')
            .in('sip_id', ids),
          supabase
            .from('drink_bookmarks')
            .select('drink_name')
            .eq('user_id', userId ?? '')
            .eq('drink_name', name.trim())
            .maybeSingle(),
        ]);
        if (cancelled) return;
        setSips(r.sips);
        setError(r.error);
        setFollowing(new Set((f.data ?? []).map((x) => x.followee_id as string)));
        setLiked(new Set((l.data ?? []).map((x) => x.sip_id as string)));
        setLoads((n) => n + 1);
        setSaved(!!b.data);
      })();
      return () => {
        cancelled = true;
      };
    }, [name, userId]),
  );

  // One row per matching drink: a post with two matching drinks counts twice, each with its own rating.
  const needle = name.trim().toLowerCase();
  const all: DrinkSip[] = (sips ?? []).flatMap((s) =>
    drinksOf(s).flatMap((d, i) => (!d.drink_name.toLowerCase().includes(needle) ? [] : i === 0 ? [s] : [{ ...s, ...d }])),
  );
  const total = all.length;
  const avg = total ? all.reduce((sum, s) => sum + Number(s.taste), 0) / total : null;

  // The drink type most people log it as, e.g. "ube".
  const typeCounts = new Map<string, number>();
  for (const s of all) typeCounts.set(s.drink_type, (typeCounts.get(s.drink_type) ?? 0) + 1);
  const type = [...typeCounts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const typeLabel = DRINK_TYPES.find((d) => d.value === type)?.label;

  // Most ordered (design p.107): the commonest choice for each, as a share of sips that recorded it.
  const mostOf = (values: (string | null)[], label: (v: string) => string) => {
    const counts = new Map<string, number>();
    for (const v of values) if (v !== null) counts.set(v, (counts.get(v) ?? 0) + 1);
    const best = [...counts].sort((a, b) => b[1] - a[1])[0];
    const recorded = [...counts.values()].reduce((a, b) => a + b, 0);
    return best ? { label: label(best[0]), pct: pct(best[1], recorded) } : null;
  };
  const labelIn = (options: readonly { value: string; label: string }[]) => (v: string) => options.find((o) => o.value === v)?.label ?? v;
  const mostOrdered = [
    mostOf(
      all.map((s) => s.served),
      labelIn(SERVED),
    ),
    mostOf(
      all.map((s) => s.milk),
      labelIn(MILKS),
    ),
    mostOf(
      all.map((s) => (s.sweetness === null ? null : String(s.sweetness))),
      (v) => `${v}% sweet`,
    ),
  ].filter((x): x is { label: string; pct: number } => !!x);

  // Save for later: shows at once, undone if the database says no.
  async function toggleSaved() {
    if (!userId) return;
    const on = !saved;
    haptic();
    setSaved(on);
    const { error } = on
      ? await supabase.from('drink_bookmarks').insert({ drink_name: name.trim(), drink_type: type })
      : await supabase.from('drink_bookmarks').delete().eq('user_id', userId).eq('drink_name', name.trim());
    if (error && error.code !== '23505') {
      setSaved(!on);
      setError(error.message);
    }
  }

  const flavors = new Map<string, number>();
  for (const s of all) for (const f of s.flavors ?? []) flavors.set(f, (flavors.get(f) ?? 0) + 1);
  const topFlavors = [...flavors].sort((a, b) => b[1] - a[1]).slice(0, 6);

  // Per cafe: rating, price, which name it goes by there, and who you follow that tried it.
  const byCafe = new Map<string, Cafe & { sum: number; prices: number[]; names: Map<string, number> }>();
  for (const s of all) {
    if (!s.places) continue;
    const c = byCafe.get(s.place_id) ?? {
      id: s.place_id,
      name: s.places.name ?? 'Google Maps spot',
      area: s.places.area,
      sips: 0,
      avg: 0,
      sum: 0,
      price: null,
      prices: [] as number[],
      variant: '',
      names: new Map(),
      friends: [] as string[],
      tried: false,
      at: s.places.lat != null && s.places.lng != null ? { latitude: s.places.lat, longitude: s.places.lng } : null,
    };
    c.sips += 1;
    c.sum += Number(s.taste);
    if (s.price != null) c.prices.push(Number(s.price));
    const n = s.drink_name.trim();
    c.names.set(n, (c.names.get(n) ?? 0) + 1);
    if (s.user_id === userId) c.tried = true;
    else if (following.has(s.user_id) && !c.friends.includes(authorOf(s))) c.friends.push(authorOf(s));
    byCafe.set(s.place_id, c);
  }
  const cafes: Cafe[] = [...byCafe.values()].map((c) => ({
    ...c,
    avg: c.sum / c.sips,
    price: c.prices.length ? c.prices.reduce((a, b) => a + b, 0) / c.prices.length : null,
    variant: [...c.names].sort((a, b) => b[1] - a[1])[0][0],
  }));
  const ranked = cafes.filter((c) => c.sips >= RANKED_AT).sort((a, b) => b.avg - a.avg || b.sips - a.sips);
  const gathering = cafes.filter((c) => c.sips < RANKED_AT).sort((a, b) => b.sips - a.sips);
  const shown = ranked.filter((c) =>
    filter === 'near'
      ? !!me && !!c.at && distanceKm(me, c.at) <= NEAR_KM
      : filter === 'friends'
        ? c.friends.length > 0
        : filter === 'tried'
          ? c.tried
          : filter === 'not'
            ? !c.tried
            : true,
  );

  // Whole posts here, so one post never shows twice.
  const posts = sips ?? [];
  const top = [...posts].sort(byRelevance)[0];
  const carousel = top ? [top, ...posts.filter((s) => s.id !== top.id).slice(0, 4)] : [];

  async function pickFilter(f: Filter) {
    if (f === 'near' && !me) {
      const here = await findMe();
      if (!here) return;
      setMe({ latitude: here.latitude, longitude: here.longitude });
    }
    setFilter(f);
  }

  const stat = (value: string, label: string, first = false) => (
    <View
      style={[styles.stat, !first && { borderLeftWidth: StyleSheet.hairlineWidth, borderColor: theme.text + '33' }]}
      accessible
      accessibilityLabel={`${value} ${label}`}>
      <ThemedText style={styles.statValue}>{value}</ThemedText>
      <ThemedText type="small">{label}</ThemedText>
    </View>
  );

  const cafeRow = (c: Cafe, i: number, rank: number | null) => (
    <Pressable
      key={c.id}
      onPress={() => router.push({ pathname: '/cafe/[id]', params: { id: c.id } })}
      accessibilityRole="button"
      style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.text + '22' }]}>
      <ThemedText style={[styles.rank, { color: theme.pink }]}>{rank ?? '·'}</ThemedText>
      <View style={[styles.square, { backgroundColor: spotColor(theme, c.id) }]} />
      <View style={styles.flex}>
        <View style={styles.nameRow}>
          <ThemedText style={{ fontWeight: '600', flexShrink: 1 }} numberOfLines={1}>
            {c.name}
          </ThemedText>
          {c.tried && (
            <View style={[styles.tick, { backgroundColor: theme.drink.matcha }]} accessible accessibilityLabel="You tried it here">
              <ThemedText style={{ color: theme.paper, fontSize: 10, lineHeight: 12, fontWeight: '700' }}>✓</ThemedText>
            </View>
          )}
        </View>
        <ThemedText type="small" numberOfLines={2}>
          {[c.variant, c.price != null && `₱${Math.round(c.price)}`, c.area?.split(',')[0]].filter(Boolean).join(' · ')}
        </ThemedText>
        {c.friends.length > 0 && (
          <ThemedText type="small" numberOfLines={1}>
            {c.friends.length > 2 ? `${c.friends.slice(0, 2).join(', ')} and ${c.friends.length - 2} more` : c.friends.join(' and ')} tried
          </ThemedText>
        )}
      </View>
      <View style={styles.right}>
        <ThemedText style={{ fontWeight: '700' }}>{rank ? `★ ${c.avg.toFixed(1)}` : 'New'}</ThemedText>
        <ThemedText type="small">
          {c.sips} {c.sips === 1 ? 'sip' : 'sips'}
        </ThemedText>
      </View>
    </Pressable>
  );

  return (
    <ThemedView style={styles.flex}>
      <BackHeader title="" />
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 40 }]}>
        {error && <ThemedText style={{ color: theme.error }}>{error}</ThemedText>}
        <View style={styles.header}>
          {/* Soft color blobs behind the title (design p.107); kept inside the scroll view's top edge, which clips. */}
          <View
            pointerEvents="none"
            style={[styles.blob, { backgroundColor: drinkColor(theme, type ?? 'other') + '33', top: 0, right: -30 }]}
          />
          <View pointerEvents="none" style={[styles.blob, styles.blobSmall, { backgroundColor: theme.pink + '26', top: 70, right: 70 }]} />
          {typeLabel && type && (
            <View style={[styles.pill, { backgroundColor: drinkColor(theme, type) }]}>
              <ThemedText type="small" style={[styles.caps, { color: theme.paper }]}>
                {typeLabel}
              </ThemedText>
            </View>
          )}
          <ThemedText style={styles.title}>{name}</ThemedText>
          {!sips && !error && <SkeletonPage hero={0} />}
          {sips && (
            <ThemedText type="small">
              {total ? `Served at ${cafes.length} ${cafes.length === 1 ? 'cafe' : 'cafes'} on Bevvy` : 'No one has logged this yet.'}
            </ThemedText>
          )}
        </View>

        {total > 0 && (
          <View style={[styles.stats, { backgroundColor: theme.card }]}>
            {stat(avg != null ? avg.toFixed(1) : '–', 'Avg taste', true)}
            {stat(total.toLocaleString(), total === 1 ? 'Sip' : 'Sips')}
            {stat(String(cafes.length), cafes.length === 1 ? 'Cafe' : 'Cafes')}
          </View>
        )}

        <View style={styles.actions}>
          <Pressable
            onPress={() => router.navigate({ pathname: '/log', params: { drinkName: name, drinkType: type ?? undefined } })}
            accessibilityRole="button"
            style={[styles.button, styles.flex, { backgroundColor: theme.primary }]}>
            <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>＋ Log this drink</ThemedText>
          </Pressable>
          <Pressable
            onPress={toggleSaved}
            accessibilityRole="button"
            accessibilityLabel={saved ? 'Remove from saved drinks' : 'Save this drink'}
            accessibilityState={{ selected: saved }}
            style={[styles.round, { backgroundColor: theme.card }]}>
            <SymbolView
              name={{ ios: saved ? 'bookmark.fill' : 'bookmark', android: saved ? 'bookmark' : 'bookmark_border' }}
              size={20}
              tintColor={saved ? theme.star : theme.text}
            />
          </Pressable>
          <Pressable
            onPress={() =>
              Share.share({
                message: `${name} on Bevvy${avg != null ? `: ★ ${avg.toFixed(1)} from ${total} ${total === 1 ? 'sip' : 'sips'}` : ''}`,
              })
            }
            accessibilityRole="button"
            accessibilityLabel="Share this drink"
            style={[styles.round, { backgroundColor: theme.card }]}>
            <SymbolView name={{ ios: 'square.and.arrow.up', android: 'share' }} size={20} tintColor={theme.text} />
          </Pressable>
        </View>

        {topFlavors.length > 0 && (
          <>
            <ThemedText style={styles.heading}>What people say</ThemedText>
            <View style={styles.tags}>
              {topFlavors.map(([f, n]) => (
                <View key={f} style={[styles.tag, { backgroundColor: theme.card }]}>
                  <ThemedText type="small" style={{ opacity: 1, fontWeight: '600' }}>
                    {f} <ThemedText type="small">{pct(n, total)}%</ThemedText>
                  </ThemedText>
                </View>
              ))}
            </View>
          </>
        )}

        {mostOrdered.length > 0 && (
          <>
            <ThemedText style={styles.heading}>Most ordered</ThemedText>
            <View style={styles.actions}>
              {mostOrdered.map((m) => (
                <View
                  key={m.label}
                  style={[styles.ordered, { backgroundColor: theme.card }]}
                  accessible
                  accessibilityLabel={`${m.label}, ${m.pct}%`}>
                  <ThemedText style={{ fontWeight: '700' }} numberOfLines={1}>
                    {m.label}
                  </ThemedText>
                  <ThemedText type="small">{m.pct}%</ThemedText>
                </View>
              ))}
            </View>
          </>
        )}

        {ranked.length > 0 && (
          <>
            <ThemedText style={styles.heading}>Best {name}</ThemedText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.chips}>
              {FILTERS.map((f) => (
                <Pressable
                  key={f.value}
                  onPress={() => pickFilter(f.value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: filter === f.value }}
                  style={[styles.chip, { backgroundColor: filter === f.value ? theme.primary : theme.card }]}>
                  <ThemedText type="small" style={{ opacity: 1, color: filter === f.value ? theme.onPrimary : theme.text }}>
                    {f.label}
                  </ThemedText>
                </Pressable>
              ))}
            </ScrollView>
            <View style={[styles.card, { backgroundColor: theme.card }]}>
              {shown.length === 0 ? (
                <ThemedText type="small" style={styles.empty}>
                  {filter === 'near' ? `No ranked cafes within ${kmText(NEAR_KM)} of you.` : 'No cafes match this filter.'}
                </ThemedText>
              ) : (
                shown.map((c, i) => cafeRow(c, i, ranked.indexOf(c) + 1))
              )}
            </View>
          </>
        )}

        {gathering.length > 0 && (
          <>
            <ThemedText type="small" style={styles.caps}>
              Still gathering sips
            </ThemedText>
            <View style={[styles.card, { backgroundColor: theme.card }]}>{gathering.slice(0, 10).map((c, i) => cafeRow(c, i, null))}</View>
            <ThemedText type="small">A cafe is ranked once it has {RANKED_AT} sips.</ThemedText>
          </>
        )}

        {/* Design p.109: a cafe's menu is the drinks logged there, so logging it at your cafe adds it. */}
        <View style={[styles.addCard, { backgroundColor: theme.card }]}>
          <View style={[styles.addIcon, { backgroundColor: theme.bg }]}>
            <SymbolView name={{ ios: 'storefront', android: 'storefront' }} size={22} tintColor={theme.text} />
          </View>
          <View style={styles.flex}>
            <ThemedText style={{ fontWeight: '700' }}>Ordered this at another spot?</ThemedText>
            <ThemedText type="small">Log it there and it shows up on that spot&apos;s menu.</ThemedText>
          </View>
          <Pressable
            onPress={() => router.navigate({ pathname: '/log', params: { drinkName: name, drinkType: type ?? undefined } })}
            accessibilityRole="button"
            accessibilityLabel={`Log ${name} at another spot`}
            style={[styles.addButton, { backgroundColor: theme.primary }]}>
            <ThemedText type="small" style={{ opacity: 1, fontWeight: '600', color: theme.onPrimary }}>
              Log it
            </ThemedText>
          </Pressable>
        </View>

        {carousel.length > 0 && (
          <>
            <ThemedText style={styles.heading}>Sips of {name}</ThemedText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.chips}>
              {carousel.map((s, i) => (
                <ReviewCard key={`${s.id}-${loads}`} review={s} liked={liked.has(s.id)} label={i === 0 ? 'Top review' : 'Recent'} compact />
              ))}
            </ScrollView>
          </>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  addCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, marginTop: 10 },
  addIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  addButton: { paddingHorizontal: 16, minHeight: 36, borderRadius: 18, justifyContent: 'center' },
  flex: { flex: 1 },
  container: { gap: 12, padding: 20, paddingTop: 4 },
  header: { gap: 12 },
  blob: { position: 'absolute', width: 180, height: 180, borderRadius: 90 },
  blobSmall: { width: 90, height: 90, borderRadius: 45 },
  actions: { flexDirection: 'row', gap: 10 },
  round: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  ordered: { flex: 1, alignItems: 'center', paddingVertical: 12, paddingHorizontal: 6, borderRadius: 16 },
  pill: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10 },
  caps: { textTransform: 'uppercase', letterSpacing: 1.2, fontSize: 11, fontWeight: '700', opacity: 1 },
  title: { fontFamily: fonts.serif, fontSize: 36, lineHeight: 42, fontWeight: '700' },
  stats: { flexDirection: 'row', paddingVertical: 14, borderRadius: 18 },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { fontFamily: fonts.serif, fontSize: 22, fontWeight: '600' },
  button: { minHeight: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  heading: { fontFamily: fonts.serif, fontSize: 22, fontWeight: '600', marginTop: 10 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16 },
  bleed: { marginHorizontal: -20 },
  chips: { gap: 8, paddingHorizontal: 20 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18 },
  card: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 4 },
  empty: { paddingVertical: 14, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
  rank: { fontFamily: fonts.serif, fontSize: 18, width: 18, textAlign: 'center' },
  square: { width: 48, height: 48, borderRadius: 12 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tick: { width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  right: { alignItems: 'flex-end' },
});
