import { router, useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GoogleAttribution } from '@/components/google-attribution';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useProfile } from '@/hooks/use-profile';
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

// shortcut: no taste profile or favorites yet (plan steps 11 and 13).
export default function ProfileScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { userId, profile } = useProfile();
  const [sips, setSips] = useState<SipRow[] | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [google, setGoogle] = useState<Map<string, GooglePlace>>(new Map());
  const [error, setError] = useState<string | null>(null);

  // Reload every time the tab opens, so a just-posted sip shows up.
  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      let cancelled = false;
      (async () => {
        const count = (column: string) =>
          supabase.from('follows').select('*', { count: 'exact', head: true }).eq(column, userId);
        const [list, tastes, following, followers] = await Promise.all([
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
        ]);
        if (cancelled) return;
        setError(list.error?.message ?? tastes.error?.message ?? null);
        const rows = (list.data as SipRow[] | null) ?? [];
        setSips(rows);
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
  const name = profile?.display_name || profile?.username || '';
  const editProfile = () => router.push('/edit-profile');

  const stat = (value: string | number, label: string) => (
    <View style={styles.stat} accessible accessibilityLabel={`${value} ${label}`}>
      <ThemedText style={styles.statValue}>{value}</ThemedText>
      <ThemedText type="small">{label}</ThemedText>
    </View>
  );

  return (
    <ThemedView style={styles.flex}>
      <ScrollView contentContainerStyle={[styles.container, { paddingTop: insets.top + 8 }]}>
        <Pressable
          onPress={() => router.push('/settings')}
          accessibilityRole="button"
          accessibilityLabel="Settings"
          hitSlop={8}
          style={[styles.gear, { backgroundColor: theme.card }]}>
          <SymbolView name={{ ios: 'gearshape', android: 'settings' }} size={24} tintColor={theme.text} />
        </Pressable>
        <View style={styles.header}>
          <View style={[styles.avatar, { backgroundColor: theme.pink }]}>
            <ThemedText style={[styles.initial, { color: theme.onPrimary }]}>{(name || '?')[0].toUpperCase()}</ThemedText>
          </View>
          <ThemedText type="title" style={styles.center}>
            {name}
          </ThemedText>
          {profile?.username && <ThemedText type="small">@{profile.username}</ThemedText>}
          {profile?.bio ? (
            <ThemedText style={styles.center}>{profile.bio}</ThemedText>
          ) : (
            <Pressable onPress={editProfile} accessibilityRole="button" hitSlop={8}>
              <ThemedText type="small" style={{ color: theme.star, opacity: 1 }}>
                + Add a bio
              </ThemedText>
            </Pressable>
          )}
          <Pressable
            onPress={editProfile}
            accessibilityRole="button"
            style={[styles.pill, { backgroundColor: theme.card }]}>
            <ThemedText type="small" style={{ opacity: 1 }}>
              Edit profile
            </ThemedText>
          </Pressable>
        </View>

        <View style={[styles.stats, { backgroundColor: theme.card }]}>
          {stat(stats?.visits ?? '–', 'Visits')}
          {stat(stats?.avg != null ? stats.avg.toFixed(1) : '–', 'Avg rating')}
          {stat(stats?.following ?? '–', 'Following')}
          {stat(stats?.followers ?? '–', 'Followers')}
        </View>

        <ThemedText style={styles.heading}>Your sips</ThemedText>
        {error && (
          <ThemedText type="small" style={{ color: theme.error, opacity: 1 }} accessibilityRole="alert">
            {error}
          </ThemedText>
        )}
        {sips?.length === 0 && <ThemedText type="small">No sips yet. Tap Log to add your first.</ThemedText>}
        {sips?.map((s) => (
          <Pressable
            key={s.id}
            onPress={() => router.push({ pathname: '/cafe/[id]', params: { id: s.place_id } })}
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
  avatar: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  initial: { fontFamily: fonts.serif, fontSize: 36, lineHeight: 44, fontWeight: '600' },
  pill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 18, marginTop: 4 },
  stats: { flexDirection: 'row', paddingVertical: 14, borderRadius: 18 },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { fontFamily: fonts.serif, fontSize: 20, fontWeight: '600' },
  heading: { fontFamily: fonts.serif, fontSize: 22, fontWeight: '600', marginTop: 8 },
  card: { gap: 2, padding: 14, borderRadius: 14 },
  gear: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
