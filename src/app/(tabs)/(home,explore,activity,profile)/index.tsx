import { router, useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, Share, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import 'expo-sqlite/localStorage/install';

import { Avatar } from '@/components/avatar';
import { FollowButton } from '@/components/follow-button';
import { Pressable } from '@/components/pressable';
import { Segmented } from '@/components/segmented';
import { drinkColor, FEED_SIP_COLUMNS, SipCard, tileFill, type FeedSip } from '@/components/sip-card';
import { DRINK_TYPES } from '@/components/sip-form';
import { SipPost } from '@/components/sip-post';
import { PinnedTop, TabHeader, useHidingTop } from '@/components/tab-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { SkeletonCards } from '@/components/skeleton';
import { useProfile } from '@/hooks/use-profile';
import { loadUpcoming, whereText, type BevvyEvent } from '@/lib/events';
import { kmText, NEAR_KM, placesNear } from '@/lib/explore';
import { loadFeaturedDrinks, type FeaturedDrink } from '@/lib/featured';
import { findMe } from '@/lib/location';
import { supabase } from '@/lib/supabase';
import { fonts, useRaised, useTheme } from '@/theme';

type Tab = 'following' | 'featured' | 'feed';
type Saved = { sips: FeedSip[]; liked: string[] };
type Person = { id: string; username: string | null; display_name: string | null; bio: string | null };

// The last feed that loaded, per tab, shown when offline (design p.55).
const cacheKey = (tab: Tab, userId: string) => `bevvy.feed.${userId}.${tab}`;
function savedFeed(tab: Tab, userId: string): Saved | null {
  try {
    return JSON.parse(localStorage.getItem(cacheKey(tab, userId)) ?? 'null');
  } catch {
    return null;
  }
}

// shortcut: only the latest 30 sips (add paging when feeds get long).
export default function HomeScreen() {
  const theme = useTheme();
  const top = useHidingTop();
  const raised = useRaised();
  const { userId, profile } = useProfile();
  const [tab, setTab] = useState<Tab>('following');
  const [drink, setDrink] = useState<string | null>(null); // Feed filter
  const [near, setNear] = useState<{ latitude: number; longitude: number } | null>(null); // "Near you" chip: where you were when you tapped it
  const [sips, setSips] = useState<FeedSip[] | null>(null);
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [soon, setSoon] = useState<BevvyEvent | null>(null);
  const [drinks, setDrinks] = useState<FeaturedDrink[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [following, setFollowing] = useState<Set<string>>(new Set());
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    if (tab === 'featured') {
      const [e, d] = await Promise.all([loadUpcoming(1), loadFeaturedDrinks()]);
      setSoon(e.events[0] ?? null);
      setDrinks(d.drinks);
      setError(d.error);
      return;
    }
    let query = supabase
      .from('sips')
      .select(FEED_SIP_COLUMNS)
      .order('created_at', { ascending: false })
      .order('created_at', { referencedTable: 'sip_photos' })
      .limit(30);
    // Couldn't reach Bevvy (offline): keep showing the saved feed instead of an empty one.
    // People you muted (Mute on their profile) stay out of both feeds; only you can read your mutes.
    const mutedIds = async () => ((await supabase.from('mutes').select('muted_id')).data ?? []).map((m) => m.muted_id as string);
    const showSaved = () => {
      const saved = drink || near ? null : savedFeed(tab, userId);
      if (!saved) return false;
      setSips(saved.sips);
      setLiked(new Set(saved.liked));
      setError(null);
      return true;
    };
    if (tab === 'following') {
      // shortcut: sends the whole followee list in the URL twice (posts and cross-posts); fine for a hundred or so follows, use a database view beyond that.
      const [{ data, error: followsError }, muted] = await Promise.all([
        supabase.from('follows').select('followee_id').eq('follower_id', userId),
        mutedIds(),
      ]);
      if (followsError && showSaved()) return;
      const ids = (data ?? []).map((f) => f.followee_id).filter((id) => !muted.includes(id));
      if (ids.length === 0) {
        // Your feed is quiet: suggest a few people (the newest ones, like onboarding).
        const { data: ppl } = await supabase
          .from('profiles')
          .select('id, username, display_name, bio')
          .neq('id', userId)
          .not('username', 'is', null)
          .order('created_at', { ascending: false })
          .limit(8);
        setPeople(ppl ?? []);
        setSips([]);
        return;
      }
      query = query.or(`user_id.in.(${ids.join(',')}),collab_ids.ov.{${ids.join(',')}}`); // their sips and cross-posts they accepted
    } else {
      // RLS already limits this to public sips, mutuals' sips and your own; keep your private ones out of the Feed.
      query = query.neq('visibility', 'private');
      if (drink) query = query.eq('drink_type', drink);
      if (near) {
        const ids = await placesNear(near).catch(() => null);
        if (!ids?.length) {
          setError(ids ? null : "Couldn't load spots near you.");
          setSips([]);
          return;
        }
        query = query.in('place_id', ids);
      }
      const muted = await mutedIds();
      if (muted.length) query = query.not('user_id', 'in', `(${muted.join(',')})`);
    }
    const { data, error } = await query;
    if (error && showSaved()) return;
    const rows = (data as FeedSip[] | null) ?? [];
    const mine = await supabase
      .from('likes')
      .select('sip_id')
      .eq('user_id', userId)
      .in(
        'sip_id',
        rows.map((s) => s.id),
      );
    setError(error?.message ?? null);
    setLiked(new Set((mine.data ?? []).map((l) => l.sip_id)));
    setSips(rows);
    if (!error && !mine.error && !drink && !near)
      localStorage.setItem(cacheKey(tab, userId), JSON.stringify({ sips: rows, liked: (mine.data ?? []).map((l) => l.sip_id) }));
  }, [tab, userId, drink, near]);

  // Reload when the tab opens, the Following/Featured/Feed switch changes or a drink is picked.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  function switchTab(v: Tab | null) {
    if (!v || v === tab) return;
    top.show(); // a new tab starts with its title and tabs in view
    setSips(null);
    setTab(v);
  }

  const heading = (title: string, onSeeAll?: () => void) => (
    <View style={styles.headingRow}>
      <ThemedText style={styles.heading}>{title}</ThemedText>
      {onSeeAll && (
        <Pressable onPress={onSeeAll} accessibilityRole="button" hitSlop={8}>
          <ThemedText type="small" style={{ color: theme.star, opacity: 1, fontWeight: '600' }}>
            See all
          </ThemedText>
        </Pressable>
      )}
    </View>
  );

  const openDrink = (name: string) => router.push({ pathname: '/drink/[name]', params: { name } });

  // Featured: your kinds of drinks first, then the most logged.
  const loves = profile?.loves ?? [];
  const suggested = [...drinks]
    .sort((a, b) => Number(loves.includes(b.type)) - Number(loves.includes(a.type)) || b.sips - a.sips)
    .slice(0, 8);
  const rated = drinks.filter((d) => d.sips >= 2).length >= 3 ? drinks.filter((d) => d.sips >= 2) : drinks;
  const topRated = [...rated].sort((a, b) => b.avg - a.avg || b.sips - a.sips).slice(0, 5);

  const featured = (
    <>
      {soon && (
        <>
          {heading('Happening soon', () => router.push('/events'))}
          <Pressable
            onPress={() => router.push({ pathname: '/event/[id]', params: { id: soon.id } })}
            accessibilityRole="button"
            style={[styles.event, tileFill(soon.drink_type ? drinkColor(theme, soon.drink_type) : theme.pink)]}>
            <View style={styles.eventTop}>
              <View style={[styles.kind, { backgroundColor: theme.paper + 'E6' }]}>
                <ThemedText type="small" style={styles.kindText}>
                  {soon.kind === 'popup' ? 'POP-UP' : soon.kind.toUpperCase()}
                </ThemedText>
              </View>
              <View style={[styles.date, { backgroundColor: theme.paper }]}>
                <ThemedText style={styles.month}>
                  {new Date(soon.starts_at).toLocaleDateString(undefined, { month: 'short' }).toUpperCase()}
                </ThemedText>
                <ThemedText style={styles.day}>{new Date(soon.starts_at).getDate()}</ThemedText>
              </View>
            </View>
            <View style={[styles.eventLabel, { backgroundColor: theme.paper + 'E6' }]}>
              <ThemedText style={styles.eventName} numberOfLines={1}>
                {soon.name}
              </ThemedText>
              <ThemedText type="small" numberOfLines={1}>
                {[whereText(soon), soon.free && 'Free entry'].filter(Boolean).join(' · ')}
              </ThemedText>
            </View>
          </Pressable>
        </>
      )}

      {suggested.length > 0 && (
        <>
          {heading('Suggested for you')}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carousel}>
            {suggested.map((d) => (
              <Pressable key={d.name} onPress={() => openDrink(d.name)} accessibilityRole="button" style={styles.drinkCard}>
                <View style={[styles.drinkTile, tileFill(drinkColor(theme, d.type))]} />
                <ThemedText style={{ fontWeight: '600' }} numberOfLines={1}>
                  {d.name}
                </ThemedText>
                <ThemedText type="small" numberOfLines={1}>
                  {d.cafe ?? `${d.sips} sips`} · ★ {d.avg.toFixed(1)}
                </ThemedText>
              </Pressable>
            ))}
          </ScrollView>
        </>
      )}

      {topRated.length > 0 && (
        <>
          {heading('Top rated all time')}
          <View style={[styles.card, raised]}>
            {topRated.map((d, i) => (
              <Pressable
                key={d.name}
                onPress={() => openDrink(d.name)}
                accessibilityRole="button"
                style={[styles.rankRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.text + '22' }]}>
                <ThemedText style={styles.rank}>{i + 1}</ThemedText>
                <View style={[styles.thumb, tileFill(drinkColor(theme, d.type))]} />
                <View style={styles.flex}>
                  <ThemedText style={{ fontWeight: '600' }} numberOfLines={1}>
                    {d.name}
                  </ThemedText>
                  <ThemedText type="small" numberOfLines={1}>
                    {[d.cafe, `${d.sips} ${d.sips === 1 ? 'sip' : 'sips'}`].filter(Boolean).join(' · ')}
                  </ThemedText>
                </View>
                <ThemedText style={{ fontWeight: '600' }}>★ {d.avg.toFixed(1)}</ThemedText>
              </Pressable>
            ))}
          </View>
        </>
      )}

      {!soon && drinks.length === 0 && !error && <ThemedText type="small">Nothing featured yet. Log a sip to get things going.</ThemedText>}
    </>
  );

  const quiet = (
    <>
      <View style={[styles.empty, raised]}>
        {/* Three friends around a dashed ring (design p.12). */}
        <View style={styles.cluster} accessible={false}>
          <View style={[styles.ring, { borderColor: theme.text + '33' }]} />
          <View style={[styles.clusterLeft]}>
            <Avatar name="M" size={52} />
          </View>
          <View style={styles.clusterMid}>
            <Avatar name="P" size={60} />
          </View>
          <View style={styles.clusterRight}>
            <Avatar name="J" size={52} />
          </View>
        </View>
        <ThemedText style={styles.emptyTitle}>Your feed is quiet</ThemedText>
        <ThemedText type="small" style={styles.center}>
          Follow people to see what they are sipping, right here.
        </ThemedText>
        <View style={styles.emptyButtons}>
          <Pressable
            onPress={() => router.navigate('/(tabs)/(explore)/explore')}
            accessibilityRole="button"
            style={[styles.button, { backgroundColor: theme.primary }]}>
            <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>Find people</ThemedText>
          </Pressable>
          <Pressable
            onPress={() => Share.share({ message: 'I log my matcha, ube and coffee on Bevvy. Join me!' })}
            accessibilityRole="button"
            style={[styles.button, { backgroundColor: theme.text + '10' }]}>
            <ThemedText style={{ fontWeight: '600' }}>Invite friends</ThemedText>
          </Pressable>
        </View>
      </View>

      {people.length > 0 && (
        <>
          {heading('Suggested for you')}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carousel}>
            {people.map((p) => {
              const name = p.display_name || p.username || 'Someone';
              return (
                <Pressable
                  key={p.id}
                  onPress={() => router.push({ pathname: '/user/[id]', params: { id: p.id } })}
                  accessibilityRole="button"
                  style={[styles.person, raised]}>
                  <Avatar name={name} size={56} userId={p.id} />
                  <ThemedText style={{ fontWeight: '600' }} numberOfLines={1}>
                    {name}
                  </ThemedText>
                  <ThemedText type="small" numberOfLines={1} style={styles.center}>
                    @{p.username}
                    {p.bio ? ` · ${p.bio}` : ''}
                  </ThemedText>
                  <FollowButton
                    targetId={p.id}
                    following={following.has(p.id)}
                    onChange={(f) =>
                      setFollowing((prev) => {
                        const next = new Set(prev);
                        if (f) next.add(p.id);
                        else next.delete(p.id);
                        return next;
                      })
                    }
                  />
                </Pressable>
              );
            })}
          </ScrollView>
        </>
      )}

      <Pressable onPress={() => switchTab('featured')} accessibilityRole="button" style={styles.link}>
        <ThemedText type="small" style={{ color: theme.star, opacity: 1, fontWeight: '600' }}>
          Browse Featured instead
        </ThemedText>
      </Pressable>
    </>
  );

  return (
    <ThemedView style={styles.flex}>
      <PinnedTop top={top}>
        <TabHeader
          title="bevvy"
          brand
          right={
            <Pressable
              onPress={() => router.navigate('/(tabs)/(explore)/explore')}
              accessibilityRole="button"
              accessibilityLabel="Search"
              hitSlop={8}
              style={[styles.circle, { backgroundColor: theme.card }]}>
              <SymbolView name={{ ios: 'magnifyingglass', android: 'search' }} size={18} tintColor={theme.text} />
            </Pressable>
          }
        />

        <Segmented
          label="Feed"
          options={[
            { value: 'following', label: 'Following' },
            { value: 'featured', label: 'Featured' },
            { value: 'feed', label: 'Feed' },
          ]}
          value={tab}
          onChange={switchTab}
        />

        {tab === 'feed' && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipStrip}>
            <Pressable
              onPress={async () => {
                if (near) return;
                const here = await findMe();
                if (!here) return;
                setSips(null);
                setDrink(null);
                setNear({ latitude: here.latitude, longitude: here.longitude });
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: !!near }}
              style={[styles.chip, styles.nearChip, { backgroundColor: near ? theme.primary : theme.text + '12' }]}>
              <SymbolView name={{ ios: 'location.fill', android: 'near_me' }} size={12} tintColor={near ? theme.onPrimary : theme.text} />
              <ThemedText type="small" style={{ opacity: 1, color: near ? theme.onPrimary : theme.text }}>
                Near you
              </ThemedText>
            </Pressable>
            {[{ value: null, label: 'All' }, ...DRINK_TYPES].map((d) => {
              const on = !near && drink === d.value;
              return (
                <Pressable
                  key={d.label}
                  onPress={() => {
                    if (on) return;
                    setSips(null);
                    setNear(null);
                    setDrink(d.value);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  style={[styles.chip, { backgroundColor: on ? theme.primary : theme.text + '12' }]}>
                  <ThemedText type="small" style={{ opacity: 1, color: on ? theme.onPrimary : theme.text }}>
                    {d.label}
                  </ThemedText>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </PinnedTop>
      <Animated.ScrollView
        {...top.scroll}
        contentContainerStyle={[styles.container, { paddingTop: top.height + 12 }]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.text} progressViewOffset={top.height} />
        }>
        {error && (
          <ThemedText type="small" style={{ color: theme.error, opacity: 1 }} accessibilityRole="alert">
            {error}
          </ThemedText>
        )}

        {tab === 'featured' && featured}
        {tab !== 'featured' && sips === null && !error && <SkeletonCards />}
        {tab === 'following' && sips?.length === 0 && quiet}
        {tab === 'feed' && sips?.length === 0 && (
          <ThemedText type="small">
            {near
              ? `No sips within ${kmText(NEAR_KM)} of you yet.`
              : drink
                ? 'No sips of this drink yet.'
                : 'No sips yet. Be the first: tap Log.'}
          </ThemedText>
        )}

        {tab === 'following' && sips?.map((s) => <SipPost key={s.id} sip={s} liked={liked.has(s.id)} />)}
        {tab === 'feed' && sips?.map((s) => <SipCard key={s.id} sip={s} liked={liked.has(s.id)} />)}
      </Animated.ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  container: { gap: 14, padding: 20, paddingBottom: 120 },
  circle: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }, // as tall as the tab title
  chipStrip: { marginHorizontal: -20 },
  chips: { gap: 8, paddingHorizontal: 20 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18 },
  nearChip: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  headingRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 6 },
  heading: { fontFamily: fonts.serif, fontSize: 22, lineHeight: 28, fontWeight: '700' },
  // Happening soon
  event: { height: 190, borderRadius: 24, padding: 12, justifyContent: 'space-between', overflow: 'hidden' },
  eventTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  kind: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  kindText: { fontSize: 11, lineHeight: 14, fontWeight: '700', letterSpacing: 0.8, opacity: 1 },
  date: { width: 46, paddingVertical: 4, borderRadius: 12, alignItems: 'center' },
  month: { fontSize: 10, lineHeight: 12, fontWeight: '700', opacity: 0.6 },
  day: { fontFamily: fonts.serif, fontSize: 22, lineHeight: 26, fontWeight: '700' },
  eventLabel: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 }, // card radius 24 minus its 12 padding
  eventName: { fontFamily: fonts.serif, fontSize: 18, lineHeight: 23, fontWeight: '700' },
  // Suggested drinks and people
  carousel: { gap: 12, paddingRight: 20 },
  drinkCard: { width: 130, gap: 2 },
  drinkTile: { height: 120, borderRadius: 16, marginBottom: 6 },
  person: { width: 150, borderRadius: 20, padding: 14, gap: 4, alignItems: 'center' },
  // Top rated
  card: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 4 },
  rankRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  rank: { width: 16, fontFamily: fonts.serif, fontSize: 18, fontWeight: '700', opacity: 0.5 },
  thumb: { width: 44, height: 44, borderRadius: 10 },
  // Your feed is quiet
  empty: { alignItems: 'center', gap: 10, padding: 24, borderRadius: 24 },
  cluster: { width: 200, height: 96, marginBottom: 4 },
  ring: { position: 'absolute', left: 10, right: 10, top: 18, bottom: 6, borderRadius: 100, borderWidth: 1.5, borderStyle: 'dashed' },
  clusterLeft: { position: 'absolute', left: 18, top: 30 },
  clusterMid: { position: 'absolute', left: 70, top: 0 },
  clusterRight: { position: 'absolute', right: 18, top: 30 },
  emptyTitle: { fontFamily: fonts.serif, fontSize: 24, lineHeight: 30, fontWeight: '600' },
  emptyButtons: { flexDirection: 'row', gap: 10, marginTop: 6 },
  button: { flex: 1, minHeight: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  link: { alignSelf: 'center', padding: 8 },
});
