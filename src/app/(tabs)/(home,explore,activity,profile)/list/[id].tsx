import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useEffectEvent, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MapView, { Marker } from 'react-native-maps';

import { Pressable } from '@/components/pressable';
import { Avatar } from '@/components/avatar';
import { BackHeader } from '@/components/back-header';
import { GoogleAttribution } from '@/components/google-attribution';
import { ListMosaic } from '@/components/list-mosaic';
import { Segmented } from '@/components/segmented';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { SkeletonPage } from '@/components/skeleton';
import { useProfile } from '@/hooks/use-profile';
import { BEVVY_TRUSTED_AT, blendedRating, loadCafeStats, type CafeStats } from '@/lib/explore';
import { LIST_COLUMNS, spotColor, spotsOf, spotsText, VISIBILITY_LABEL, type List } from '@/lib/lists';
import { GOOGLE_SEARCH, googleRatings, type GoogleRating } from '@/lib/places';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

const MANILA = { latitude: 14.5995, longitude: 120.9842, latitudeDelta: 0.2, longitudeDelta: 0.2 };

// shortcut: no per-spot notes, sharing or drag-to-reorder (Edit has up/down instead).
export default function ListScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { userId } = useProfile();
  const [list, setList] = useState<List | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [visited, setVisited] = useState<Set<string>>(new Set());
  const [bookmarked, setBookmarked] = useState<Set<string>>(new Set());
  const [stats, setStats] = useState<Map<string, CafeStats>>(new Map());
  const [gRatings, setGRatings] = useState<Map<string, GoogleRating>>(new Map());
  const [view, setView] = useState<'list' | 'map'>('list');
  const [followers, setFollowers] = useState<string[]>([]); // user IDs following this list

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        const { data, error } = await supabase.from('lists').select(LIST_COLUMNS).eq('id', id).maybeSingle();
        const l = data as unknown as List | null;
        const ids = l ? l.list_spots.map((s) => s.place_id) : [];
        const [v, b, s, lf] = await Promise.all([
          supabase
            .from('sips')
            .select('place_id')
            .eq('user_id', userId ?? '')
            .in('place_id', ids),
          supabase.from('bookmarks').select('place_id').in('place_id', ids),
          loadCafeStats(),
          supabase.from('list_follows').select('user_id').eq('list_id', id),
        ]);
        if (cancelled) return;
        setList(l);
        setError(error?.message ?? (l ? null : 'This list is private or was deleted.'));
        setVisited(new Set((v.data ?? []).map((r) => r.place_id as string)));
        setBookmarked(new Set((b.data ?? []).map((r) => r.place_id as string)));
        setStats(s.stats);
        setFollowers((lf.data ?? []).map((r) => r.user_id as string));
      })();
      return () => {
        cancelled = true;
      };
    }, [id, userId]),
  );

  const spots = list ? spotsOf(list) : [];

  // Like Explore: spots with fewer than BEVVY_TRUSTED_AT sips and no starting score borrow Google's stars (testing only).
  const thin = spots.filter((s) => s.bevvy_score == null && (stats.get(s.id)?.sips ?? 0) < BEVVY_TRUSTED_AT);
  const loadRatings = useEffectEvent(() => {
    googleRatings(thin).then(setGRatings, () => {});
  });
  const thinKey = GOOGLE_SEARCH ? thin.map((s) => s.id).join(',') : '';
  useEffect(() => {
    if (thinKey) loadRatings();
  }, [thinKey]);
  const usedGoogle = thin.some((s) => blendedRating(stats.get(s.id), gRatings.get(s.id))?.google);
  const mine = list?.user_id === userId;
  const author = list?.profiles?.display_name || list?.profiles?.username || '';
  const beenTo = spots.filter((s) => visited.has(s.id)).length;
  const followingList = !!userId && followers.includes(userId);

  // Follow list: shows at once, undone if the database says no.
  async function toggleFollow() {
    if (!userId) return;
    const on = !followingList;
    const before = followers;
    setFollowers(on ? [...followers, userId] : followers.filter((f) => f !== userId));
    const { error } = on
      ? await supabase.from('list_follows').insert({ list_id: id })
      : await supabase.from('list_follows').delete().eq('list_id', id).eq('user_id', userId);
    if (error && error.code !== '23505') {
      setFollowers(before);
      setError(error.message);
    }
  }

  async function toggleBookmark(placeId: string) {
    const on = !bookmarked.has(placeId);
    const flip = (add: boolean) =>
      setBookmarked((prev) => {
        const next = new Set(prev);
        if (add) next.add(placeId);
        else next.delete(placeId);
        return next;
      });
    flip(on);
    const { error } = on
      ? await supabase.from('bookmarks').insert({ place_id: placeId })
      : await supabase
          .from('bookmarks')
          .delete()
          .eq('place_id', placeId)
          .eq('user_id', userId ?? '');
    if (error && error.code !== '23505') flip(!on);
  }

  async function saveAll() {
    const missing = spots.filter((s) => !bookmarked.has(s.id) && !visited.has(s.id));
    if (!missing.length) return;
    const { error } = await supabase.from('bookmarks').upsert(
      missing.map((s) => ({ place_id: s.id })),
      { ignoreDuplicates: true },
    );
    if (!error) setBookmarked((prev) => new Set([...prev, ...missing.map((s) => s.id)]));
  }

  const pinned = spots.filter((s) => s.lat != null && s.lng != null);

  return (
    <ThemedView style={styles.flex}>
      <BackHeader title="List" />
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 40 }]}>
        {error && <ThemedText style={{ color: theme.error }}>{error}</ThemedText>}
        {!list && !error && <SkeletonPage />}
        {list && (
          <>
            <ListMosaic placeIds={spots.map((s) => s.id)} style={styles.hero} radius={22} />
            <ThemedText style={styles.title}>{list.name}</ThemedText>
            {list.description && <ThemedText>{list.description}</ThemedText>}
            <Pressable
              onPress={() => router.push({ pathname: '/user/[id]', params: { id: list.user_id } })}
              accessibilityRole="link"
              style={styles.row}>
              <Avatar name={author} size={32} userId={list.user_id} />
              <View style={styles.flex}>
                <ThemedText type="small" style={{ opacity: 1 }}>
                  <ThemedText type="small" style={{ opacity: 1, fontWeight: '700' }}>
                    {mine ? 'You' : author}
                  </ThemedText>{' '}
                  · {spotsText(spots.length)}
                  {followers.length > 0 ? ` · ${followers.length} ${followers.length === 1 ? 'follower' : 'followers'}` : ''} ·{' '}
                  {VISIBILITY_LABEL[list.visibility]}
                </ThemedText>
                {spots.length > 0 && (
                  <ThemedText type="small">
                    You have been to {beenTo} of {spots.length}
                  </ThemedText>
                )}
              </View>
            </Pressable>

            <View style={styles.row}>
              {mine ? (
                <Pressable
                  onPress={() => router.push({ pathname: '/list/edit', params: { id: list.id } })}
                  accessibilityRole="button"
                  style={[styles.button, styles.flex, { backgroundColor: theme.primary }]}>
                  <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>Edit list</ThemedText>
                </Pressable>
              ) : (
                <>
                  <Pressable
                    onPress={toggleFollow}
                    accessibilityRole="button"
                    accessibilityState={{ selected: followingList }}
                    style={[styles.button, styles.flex, { backgroundColor: followingList ? theme.card : theme.primary }]}>
                    <ThemedText style={{ color: followingList ? theme.text : theme.onPrimary, fontWeight: '600' }}>
                      {followingList ? '✓ Following' : 'Follow list'}
                    </ThemedText>
                  </Pressable>
                  <Pressable
                    onPress={saveAll}
                    accessibilityRole="button"
                    style={[styles.button, styles.flex, { backgroundColor: theme.card }]}>
                    <ThemedText style={{ fontWeight: '600' }}>Save all</ThemedText>
                  </Pressable>
                </>
              )}
            </View>

            <Segmented
              hug
              options={[
                { value: 'list', label: 'List' },
                { value: 'map', label: 'Map' },
              ]}
              value={view}
              onChange={(v) => v && setView(v)}
              style={{ alignSelf: 'center' }}
            />

            {spots.length === 0 && (
              <ThemedText type="small" style={styles.center}>
                {mine ? 'No spots yet. Tap Edit list to add some.' : 'No spots on this list yet.'}
              </ThemedText>
            )}

            {view === 'map' ? (
              <View style={styles.map}>
                <MapView
                  style={StyleSheet.absoluteFill}
                  initialRegion={
                    pinned[0]
                      ? { latitude: pinned[0].lat as number, longitude: pinned[0].lng as number, latitudeDelta: 0.12, longitudeDelta: 0.12 }
                      : MANILA
                  }>
                  {pinned.map((s, i) => (
                    <Marker
                      key={s.id}
                      coordinate={{ latitude: s.lat as number, longitude: s.lng as number }}
                      title={list.ranked ? `${i + 1}. ${s.name}` : (s.name ?? undefined)}
                      description={s.area ?? undefined}
                      pinColor={spotColor(theme, s.id)}
                      onCalloutPress={() => router.push({ pathname: '/cafe/[id]', params: { id: s.id } })}
                    />
                  ))}
                </MapView>
              </View>
            ) : (
              spots.length > 0 && (
                <View style={[styles.card, { backgroundColor: theme.card }]}>
                  {spots.map((s, i) => {
                    const rating = blendedRating(stats.get(s.id), gRatings.get(s.id), s.bevvy_score);
                    const been = visited.has(s.id);
                    const saved = bookmarked.has(s.id);
                    return (
                      <Pressable
                        key={s.id}
                        onPress={() => router.push({ pathname: '/cafe/[id]', params: { id: s.id } })}
                        accessibilityRole="button"
                        style={[styles.spot, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.text + '22' }]}>
                        {list.ranked && <ThemedText style={[styles.rank, { color: theme.pink }]}>{i + 1}</ThemedText>}
                        <View style={[styles.square, { backgroundColor: spotColor(theme, s.id) }]} />
                        <View style={styles.flex}>
                          <ThemedText style={{ fontWeight: '600' }} numberOfLines={1}>
                            {s.name}
                          </ThemedText>
                          <ThemedText type="small" numberOfLines={1}>
                            {[s.area?.split(',')[0], rating && `★ ${rating.avg.toFixed(1)}`, rating?.pick && 'Bevvy pick']
                              .filter(Boolean)
                              .join(' · ')}
                          </ThemedText>
                        </View>
                        {been ? (
                          <View
                            style={[styles.check, { backgroundColor: theme.drink.matcha }]}
                            accessible
                            accessibilityLabel="You've been here">
                            <ThemedText style={{ color: theme.paper, fontWeight: '700' }}>✓</ThemedText>
                          </View>
                        ) : (
                          <Pressable
                            onPress={() => toggleBookmark(s.id)}
                            accessibilityRole="button"
                            accessibilityLabel={saved ? 'Remove from Want to try' : 'Add to Want to try'}
                            accessibilityState={{ selected: saved }}
                            hitSlop={10}>
                            <ThemedText style={{ color: theme.star, fontSize: 20 }}>{saved ? '★' : '☆'}</ThemedText>
                          </Pressable>
                        )}
                      </Pressable>
                    );
                  })}
                  {usedGoogle && <GoogleAttribution />}
                </View>
              )
            )}
          </>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  container: { gap: 12, padding: 20, paddingTop: 4 },
  hero: { width: '100%', aspectRatio: 2 },
  title: { fontFamily: fonts.serif, fontSize: 30, lineHeight: 36, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  button: { minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 4 },
  spot: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  rank: { fontFamily: fonts.serif, fontSize: 20, width: 22, textAlign: 'center' },
  square: { width: 48, height: 48, borderRadius: 12 },
  check: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  map: { height: 380, borderRadius: 20, overflow: 'hidden' },
});
