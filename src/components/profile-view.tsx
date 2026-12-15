import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useCallback, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chevron } from '@/components/chevron';
import { Pressable } from '@/components/pressable';
import { Avatar } from '@/components/avatar';
import { GoogleAttribution } from '@/components/google-attribution';
import { drinkColor, tileFill } from '@/components/sip-card';
import { SpotTile, type Spot } from '@/components/spot-tile';
import { TasteCard } from '@/components/taste-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Bone, Skeleton } from '@/components/skeleton';
import { useProfile, type Profile } from '@/hooks/use-profile';
import { postedBy } from '@/lib/people';
import { photoUrl } from '@/lib/photos';
import { googleDetails, type GooglePlace } from '@/lib/places';
import { supabase } from '@/lib/supabase';
import { loadTaste, sharedLoves, TASTE_COLUMNS, TASTE_UNLOCK, tasteFrom, type Taste, type TasteSip } from '@/lib/taste';
import { fonts, useRaised, useTheme } from '@/theme';

type SipRow = {
  id: string;
  drink_name: string;
  drink_type: string;
  taste: number;
  sipped_on: string;
  place_id: string;
  places: { name: string | null; area: string | null; google_place_id: string | null } | null;
  sip_photos: { path: string }[];
};
type Stats = { visits: number; avg: number | null; following: number; followers: number };

/**
 * A profile page body, yours or someone else's. RLS decides which of their sips you see.
 * topBar and action are what differ: gear vs back button, Edit profile vs Follow.
 */
export function ProfileView({ profile, isMe, topBar, action }: { profile: Profile; isMe: boolean; topBar: ReactNode; action: ReactNode }) {
  const theme = useTheme();
  const raised = useRaised();
  const insets = useSafeAreaInsets();
  const userId = profile.id;
  const [sips, setSips] = useState<SipRow[] | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [taste, setTaste] = useState<Taste | null>(null);
  const [shared, setShared] = useState<string[]>([]); // drinks you both love, on someone else's profile
  const [favorites, setFavorites] = useState<Spot[]>([]);
  const [favoriteCount, setFavoriteCount] = useState(0);
  const [listCount, setListCount] = useState<number | null>(null);
  const [bookmarkCount, setBookmarkCount] = useState<number | null>(null);
  const [google, setGoogle] = useState<Map<string, GooglePlace>>(new Map());
  const viewer = useProfile().userId;
  const [mutuals, setMutuals] = useState<{ names: string[]; ids: string[]; count: number } | null>(null); // people you follow who follow them
  const [error, setError] = useState<string | null>(null);

  // Reload every time the page shows, so new sips and follows show up.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        const count = (column: string) => supabase.from('follows').select('*', { count: 'exact', head: true }).eq(column, userId);
        const [list, tastes, following, followers, favs, lists, bookmarks] = await Promise.all([
          supabase
            .from('sips')
            .select('id, drink_name, drink_type, taste, sipped_on, place_id, places(name, area, google_place_id), sip_photos(path)')
            .or(postedBy(userId)) // cross-posts they accepted show on their profile too
            .order('sipped_on', { ascending: false })
            .order('created_at', { ascending: false })
            .limit(10),
          // shortcut: loads every sip's rating and taste columns (up to 1000); move to a database view if people log more.
          supabase.from('sips').select(TASTE_COLUMNS).or(postedBy(userId)).limit(1000),
          count('follower_id'),
          count('followee_id'),
          // The top 4 in your Favorites order (design p. 42); spots never rearranged follow, oldest first.
          supabase
            .from('favorites')
            .select('place:places(id, name, area)', { count: 'exact' })
            .eq('user_id', userId)
            .order('position', { nullsFirst: false })
            .order('created_at')
            .limit(4),
          // Lists you can see (RLS hides their private ones); bookmarks are only ever your own.
          supabase.from('lists').select('*', { count: 'exact', head: true }).eq('user_id', userId),
          isMe ? supabase.from('bookmarks').select('*', { count: 'exact', head: true }).eq('user_id', userId) : null,
        ]);
        if (cancelled) return;
        setError(list.error?.message ?? tastes.error?.message ?? null);
        const rows = (list.data as unknown as SipRow[] | null) ?? [];
        setSips(rows);
        setFavorites(((favs.data ?? []) as unknown as { place: Spot | null }[]).flatMap((f) => (f.place ? [f.place] : [])));
        setFavoriteCount(favs.count ?? 0);
        setListCount(lists.count ?? 0);
        setBookmarkCount(bookmarks?.count ?? 0);
        const all = (tastes.data as unknown as TasteSip[] | null) ?? [];
        const theirs = tasteFrom(all);
        setTaste(theirs);
        // "You both like Ube and Matcha" (design p.85), once both of you have logged enough to have a taste.
        if (!isMe && viewer && theirs.total >= TASTE_UNLOCK) {
          loadTaste(viewer).then(({ taste: mine }) => {
            if (!cancelled) setShared(mine.total >= TASTE_UNLOCK ? sharedLoves(mine, theirs) : []);
          });
        }

        // "Followed by Jed, Steven and 12 others" on someone else's profile (design p.85).
        if (!isMe && viewer) {
          const { data: mine } = await supabase.from('follows').select('followee_id').eq('follower_id', viewer);
          const ids = (mine ?? []).map((f) => f.followee_id);
          const { data: m, count } = ids.length
            ? await supabase
                .from('follows')
                .select('follower_id, person:profiles!follows_follower_id_fkey(username, display_name)', { count: 'exact' })
                .eq('followee_id', userId)
                .in('follower_id', ids)
                .limit(3)
            : { data: [], count: 0 };
          if (cancelled) return;
          const people = (m ?? []) as unknown as {
            follower_id: string;
            person: { username: string | null; display_name: string | null } | null;
          }[];
          setMutuals({
            names: people.map((p) => p.person?.display_name || p.person?.username || 'Someone'),
            ids: people.map((p) => p.follower_id),
            count: count ?? 0,
          });
        }
        setStats({
          visits: all.length,
          avg: all.length ? all.reduce((sum, s) => sum + Number(s.taste), 0) / all.length : null,
          following: following.count ?? 0,
          followers: followers.count ?? 0,
        });

        // Google spots store only their ID, so names are fetched live (one billed lookup per distinct spot).
        // Spots with our own saved name skip Google; a failed lookup used to leave the name blank.
        const ids = [...new Set(rows.flatMap((r) => (r.places?.google_place_id && !r.places.name ? [r.places.google_place_id] : [])))];
        try {
          const found = await googleDetails(ids);
          if (!cancelled) setGoogle(new Map(found.map((p) => [p.placeId, p])));
        } catch {
          if (!cancelled) setError('Could not load cafe names from Google.');
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [userId, isMe, viewer]),
  );

  const spotOf = (s: SipRow) => {
    const gid = s.places?.google_place_id;
    if (!gid || s.places?.name) return [s.places?.name, s.places?.area];
    const g = google.get(gid);
    return g ? [g.name, g.area] : ['…'];
  };
  const anyGoogle = sips?.some((s) => s.places?.google_place_id && !s.places.name);
  const name = profile.display_name || profile.username || '';
  const shows = (section: string) => !profile.hidden_sections?.includes(section); // chosen in Settings
  const openVisits = () => router.push({ pathname: '/visits/[id]', params: { id: userId } });
  const openFollows = (tab: 'followers' | 'following') => router.push({ pathname: '/follows/[id]', params: { id: userId, tab } });

  const stat = (value: string | number, label: string, onPress?: () => void) => (
    <Pressable
      style={styles.stat}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${value} ${label}`}>
      <ThemedText style={styles.statValue}>{value}</ThemedText>
      <ThemedText type="small">{label}</ThemedText>
    </Pressable>
  );

  const menuRow = (icon: SymbolViewProps['name'], label: string, value: string | number, onPress?: () => void, first = false) => (
    <Pressable
      key={label}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value}`}
      style={[styles.menuRow, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.text + '22' }]}>
      <SymbolView name={icon} size={20} tintColor={theme.text} />
      <ThemedText style={[styles.flex, { fontWeight: '600' }]}>{label}</ThemedText>
      <ThemedText type="small">{value}</ThemedText>
      {onPress && <Chevron />}
    </Pressable>
  );

  return (
    <ThemedView style={styles.flex}>
      <ScrollView contentContainerStyle={[styles.container, { paddingTop: insets.top + 8 }]}>
        {topBar}
        <View style={styles.header}>
          <Avatar name={name} size={88} userId={profile.id} />
          <ThemedText type="title" style={styles.center}>
            {name}
          </ThemedText>
          {profile.username && <ThemedText type="small">@{profile.username}</ThemedText>}
          {profile.bio ? (
            <ThemedText style={styles.center}>{profile.bio}</ThemedText>
          ) : (
            isMe && (
              <Pressable onPress={() => router.push('/edit-profile')} accessibilityRole="button" hitSlop={8}>
                <ThemedText type="small" style={{ color: theme.star, opacity: 1 }}>
                  + Add a bio
                </ThemedText>
              </Pressable>
            )
          )}
          {action}
          {!!mutuals?.count && (
            <View style={styles.mutuals}>
              <View style={styles.stack}>
                {mutuals.names.map((n, i) => (
                  <View key={`${n}-${i}`} style={[styles.stackItem, { borderColor: theme.bg, marginLeft: i ? -8 : 0 }]}>
                    <Avatar name={n} size={22} userId={mutuals.ids[i]} />
                  </View>
                ))}
              </View>
              <ThemedText type="small" numberOfLines={1}>
                Followed by {mutuals.names.slice(0, 2).join(', ')}
                {mutuals.count > 2 ? ` and ${mutuals.count - 2} ${mutuals.count - 2 === 1 ? 'other' : 'others'}` : ''}
              </ThemedText>
            </View>
          )}
        </View>

        <View style={[styles.stats, raised]}>
          {stat(stats?.visits ?? '–', 'Visits', openVisits)}
          <View style={[styles.divider, { backgroundColor: theme.text + '1A' }]} />
          {stat(stats?.avg != null ? stats.avg.toFixed(1) : '–', 'Avg rating')}
          <View style={[styles.divider, { backgroundColor: theme.text + '1A' }]} />
          {stat(stats?.following ?? '–', 'Following', () => openFollows('following'))}
          <View style={[styles.divider, { backgroundColor: theme.text + '1A' }]} />
          {stat(stats?.followers ?? '–', 'Followers', () => openFollows('followers'))}
        </View>

        {taste && shows('taste') && (
          <TasteCard
            taste={taste}
            shared={shared}
            isMe={isMe}
            title={isMe ? 'Your taste' : `${name.split(' ')[0]}'s taste`}
            onOpen={() => router.push({ pathname: '/taste/[id]', params: { id: userId } })}
          />
        )}

        {shows('favorites') && (
          <>
            <View style={styles.headingRow}>
              <ThemedText style={styles.heading}>Favorites</ThemedText>
              {favoriteCount > 0 && (
                <Pressable
                  onPress={() => router.push({ pathname: '/favorites/[id]', params: { id: userId } })}
                  accessibilityRole="button"
                  hitSlop={8}>
                  <ThemedText type="small" style={{ color: theme.star, opacity: 1 }}>
                    See all {favoriteCount}
                  </ThemedText>
                </Pressable>
              )}
            </View>
            {favoriteCount === 0 ? (
              <View style={[styles.emptyCard, raised]}>
                <ThemedText type="small" style={styles.center}>
                  {isMe ? 'Heart a cafe on its page and your top 4 show up here.' : 'No favorites yet.'}
                </ThemedText>
              </View>
            ) : (
              <View style={styles.favRow}>
                {favorites.map((f, i) => (
                  <SpotTile key={f.id} spot={f} index={i} style={styles.favTile} />
                ))}
              </View>
            )}
          </>
        )}

        {shows('recent_visits') && (
          <>
            <View style={styles.headingRow}>
              <ThemedText style={styles.heading}>Recent visits</ThemedText>
              {!!sips?.length && (
                <Pressable onPress={openVisits} accessibilityRole="button" hitSlop={8}>
                  <ThemedText type="small" style={{ color: theme.star, opacity: 1 }}>
                    See all
                  </ThemedText>
                </Pressable>
              )}
            </View>
            {error && (
              <ThemedText type="small" style={{ color: theme.error, opacity: 1 }} accessibilityRole="alert">
                {error}
              </ThemedText>
            )}
            {sips === null && !error && (
              <Skeleton style={styles.skeletonRow}>
                {[0, 1, 2].map((i) => (
                  <Bone key={i} w={150} h={150} r={16} />
                ))}
              </Skeleton>
            )}
            {sips?.length === 0 ? (
              <View style={[styles.emptyCard, raised]}>
                <ThemedText type="small" style={styles.center}>
                  {isMe ? 'No visits yet. Tap Log to add your first sip.' : 'No visits to show yet.'}
                </ThemedText>
              </View>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.carousel}>
                {sips?.map((s) => {
                  const stars = Math.round(Number(s.taste));
                  return (
                    <Pressable
                      key={s.id}
                      onPress={() => router.push({ pathname: '/sip/[id]', params: { id: s.id } })}
                      accessibilityRole="button"
                      accessibilityLabel={`${s.drink_name}, ${spotOf(s)[0] ?? ''}, ${s.taste} stars`}
                      style={styles.visit}>
                      <View style={[styles.visitImage, { ...tileFill(drinkColor(theme, s.drink_type)) }]}>
                        {s.sip_photos[0] && (
                          <Image source={{ uri: photoUrl(s.sip_photos[0].path) }} style={StyleSheet.absoluteFill} contentFit="cover" />
                        )}
                      </View>
                      <ThemedText style={{ fontWeight: '600' }} numberOfLines={1}>
                        {s.drink_name}
                      </ThemedText>
                      <ThemedText type="small" numberOfLines={1}>
                        {spotOf(s)[0]}
                      </ThemedText>
                      <ThemedText type="small" style={{ color: theme.star, opacity: 1 }}>
                        {'★'.repeat(stars) + '☆'.repeat(5 - stars)}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </>
        )}

        <View style={[styles.menu, raised]}>
          {menuRow({ ios: 'mappin', android: 'location_on' }, 'Visits', stats?.visits ?? '–', openVisits, true)}
          {menuRow({ ios: 'list.bullet', android: 'list' }, 'Lists', listCount ?? '–', () =>
            router.push({ pathname: '/lists/[id]', params: { id: userId } }),
          )}
          {isMe && menuRow({ ios: 'bookmark', android: 'bookmark' }, 'Bookmarks', bookmarkCount ?? '–', () => router.push('/bookmarks'))}
        </View>
        {!isMe && (
          <ThemedText type="small" style={styles.center}>
            Only {name}&apos;s public and mutual sips are shown.
          </ThemedText>
        )}
        {anyGoogle && <GoogleAttribution />}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 12, padding: 20, paddingBottom: 120 },
  header: { alignItems: 'center', gap: 6 },
  center: { textAlign: 'center' },
  stats: { flexDirection: 'row', paddingVertical: 14, borderRadius: 18 },
  stat: { flex: 1, alignItems: 'center' },
  divider: { width: StyleSheet.hairlineWidth, marginVertical: 4 },
  mutuals: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  stack: { flexDirection: 'row' },
  stackItem: { borderWidth: 2, borderRadius: 13 },
  statValue: { fontFamily: fonts.serif, fontSize: 20, fontWeight: '600' },
  heading: { fontFamily: fonts.serif, fontSize: 22, fontWeight: '600', marginTop: 8 },
  headingRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  emptyCard: { padding: 18, borderRadius: 18 },
  favRow: { flexDirection: 'row', gap: 10 },
  favTile: { width: '22.5%' },
  bleed: { marginHorizontal: -20 },
  carousel: { gap: 12, paddingHorizontal: 20 },
  visit: { width: 150, gap: 2 },
  skeletonRow: { flexDirection: 'row', gap: 12, overflow: 'hidden' },
  visitImage: { height: 110, borderRadius: 16, overflow: 'hidden', marginBottom: 6 },
  menu: { borderRadius: 18, paddingHorizontal: 16, marginTop: 8 },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52 },
});
