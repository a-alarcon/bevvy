import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { GoogleAttribution } from '@/components/google-attribution';
import { SpotTile, type Spot } from '@/components/spot-tile';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import type { Profile } from '@/hooks/use-profile';
import { googleDetails, type GooglePlace } from '@/lib/places';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

type SipRow = {
  id: string;
  drink_name: string;
  taste: number;
  sipped_on: string;
  place_id: string;
  places: { name: string | null; area: string | null; google_place_id: string | null } | null;
};
type Stats = { visits: number; avg: number | null; following: number; followers: number };

/**
 * A profile page body, yours or someone else's. RLS decides which of their sips you see.
 * topBar and action are what differ: gear vs back button, Edit profile vs Follow.
 */
export function ProfileView({
  profile,
  isMe,
  topBar,
  action,
}: {
  profile: Profile;
  isMe: boolean;
  topBar: ReactNode;
  action: ReactNode;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const userId = profile.id;
  const [sips, setSips] = useState<SipRow[] | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [favorites, setFavorites] = useState<Spot[]>([]);
  const [favoriteCount, setFavoriteCount] = useState(0);
  const [google, setGoogle] = useState<Map<string, GooglePlace>>(new Map());
  const [error, setError] = useState<string | null>(null);

  // Reload every time the page shows, so new sips and follows show up.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        const count = (column: string) =>
          supabase.from('follows').select('*', { count: 'exact', head: true }).eq(column, userId);
        const [list, tastes, following, followers, favs] = await Promise.all([
          supabase
            .from('sips')
            .select('id, drink_name, taste, sipped_on, place_id, places(name, area, google_place_id)')
            .eq('user_id', userId)
            .order('created_at', { ascending: false })
            .limit(50),
          // shortcut: loads every rating to average them (up to 1000); move to a database view if people log more.
          supabase.from('sips').select('taste').eq('user_id', userId),
          count('follower_id'),
          count('followee_id'),
          // The first 4 hearted are the "top 4" (design p. 42).
          supabase
            .from('favorites')
            .select('place:places(id, name, area)', { count: 'exact' })
            .eq('user_id', userId)
            .order('created_at')
            .limit(4),
        ]);
        if (cancelled) return;
        setError(list.error?.message ?? tastes.error?.message ?? null);
        const rows = (list.data as SipRow[] | null) ?? [];
        setSips(rows);
        setFavorites(((favs.data ?? []) as unknown as { place: Spot | null }[]).flatMap((f) => (f.place ? [f.place] : [])));
        setFavoriteCount(favs.count ?? 0);
        const all = tastes.data ?? [];
        setStats({
          visits: all.length,
          avg: all.length ? all.reduce((sum, s) => sum + Number(s.taste), 0) / all.length : null,
          following: following.count ?? 0,
          followers: followers.count ?? 0,
        });

        // Google spots store only their ID, so names are fetched live (one billed lookup per distinct spot).
        const ids = [...new Set(rows.map((r) => r.places?.google_place_id).filter((id): id is string => !!id))];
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
    }, [userId]),
  );

  const spotOf = (s: SipRow) => {
    const gid = s.places?.google_place_id;
    if (!gid) return [s.places?.name, s.places?.area];
    const g = google.get(gid);
    return g ? [g.name, g.area] : ['…'];
  };
  const anyGoogle = sips?.some((s) => s.places?.google_place_id);
  const name = profile.display_name || profile.username || '';
  const openFollows = (tab: 'followers' | 'following') =>
    router.push({ pathname: '/follows/[id]', params: { id: userId, tab } });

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

  return (
    <ThemedView style={styles.flex}>
      <ScrollView contentContainerStyle={[styles.container, { paddingTop: insets.top + 8 }]}>
        {topBar}
        <View style={styles.header}>
          <Avatar name={name} size={88} />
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
        </View>

        <View style={[styles.stats, { backgroundColor: theme.card }]}>
          {stat(stats?.visits ?? '–', 'Visits')}
          {stat(stats?.avg != null ? stats.avg.toFixed(1) : '–', 'Avg rating')}
          {stat(stats?.following ?? '–', 'Following', () => openFollows('following'))}
          {stat(stats?.followers ?? '–', 'Followers', () => openFollows('followers'))}
        </View>

        <View style={styles.headingRow}>
          <ThemedText style={styles.heading}>Favorites</ThemedText>
          {favoriteCount > 0 && (
            <Pressable onPress={() => router.push({ pathname: '/favorites/[id]', params: { id: userId } })} accessibilityRole="button" hitSlop={8}>
              <ThemedText type="small" style={{ color: theme.star, opacity: 1 }}>
                See all {favoriteCount}
              </ThemedText>
            </Pressable>
          )}
        </View>
        {favoriteCount === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.card }]}>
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

        <ThemedText style={styles.heading}>{isMe ? 'Your sips' : 'Sips'}</ThemedText>
        {error && (
          <ThemedText type="small" style={{ color: theme.error, opacity: 1 }} accessibilityRole="alert">
            {error}
          </ThemedText>
        )}
        {sips?.length === 0 && (
          <ThemedText type="small">{isMe ? 'No sips yet. Tap Log to add your first.' : 'No sips to show yet.'}</ThemedText>
        )}
        {sips?.map((s) => (
          <Pressable
            key={s.id}
            onPress={() => router.push({ pathname: '/sip/[id]', params: { id: s.id } })}
            accessibilityRole="button"
            style={[styles.card, { backgroundColor: theme.card }]}>
            <ThemedText style={{ fontWeight: '600' }}>{s.drink_name}</ThemedText>
            <ThemedText type="small">{spotOf(s).filter(Boolean).join(' · ')}</ThemedText>
            <ThemedText type="small">
              <ThemedText type="small" style={{ color: theme.star, opacity: 1 }}>★ {s.taste}</ThemedText> · {s.sipped_on}
            </ThemedText>
          </Pressable>
        ))}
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
  statValue: { fontFamily: fonts.serif, fontSize: 20, fontWeight: '600' },
  heading: { fontFamily: fonts.serif, fontSize: 22, fontWeight: '600', marginTop: 8 },
  headingRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  emptyCard: { padding: 18, borderRadius: 18 },
  favRow: { flexDirection: 'row', gap: 10 },
  favTile: { width: '22.5%' },
  card: { gap: 2, padding: 14, borderRadius: 14 },
});
