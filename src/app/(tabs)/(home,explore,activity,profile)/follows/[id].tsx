import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/pressable';
import { Avatar } from '@/components/avatar';
import { BackHeader } from '@/components/back-header';
import { FollowButton } from '@/components/follow-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useProfile } from '@/hooks/use-profile';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme';

type Person = { id: string; username: string | null; display_name: string | null };
type Tab = 'followers' | 'following';

// shortcut: no search box or "followed by" line; first 200 people only. Add paging when someone has more.
export default function FollowsScreen() {
  const params = useLocalSearchParams<{ id: string; tab?: Tab }>();
  const theme = useTheme();
  const { userId } = useProfile();
  const [tab, setTab] = useState<Tab>(params.tab === 'following' ? 'following' : 'followers');
  const [owner, setOwner] = useState<Person | null>(null);
  const [people, setPeople] = useState<Person[] | null>(null);
  const [counts, setCounts] = useState({ followers: 0, following: 0 });
  const [mine, setMine] = useState<Set<string>>(new Set()); // who I follow, for the buttons

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    const count = (column: string) =>
      supabase.from('follows').select('*', { count: 'exact', head: true }).eq(column, params.id);
    // Followers of X = rows where X is the followee; show the follower's profile (and the reverse).
    const list =
      tab === 'followers'
        ? supabase.from('follows').select('person:profiles!follows_follower_id_fkey(id, username, display_name)').eq('followee_id', params.id)
        : supabase.from('follows').select('person:profiles!follows_followee_id_fkey(id, username, display_name)').eq('follower_id', params.id);
    Promise.all([
      supabase.from('profiles').select('id, username, display_name').eq('id', params.id).single(),
      list.order('created_at', { ascending: false }).limit(200),
      supabase.from('follows').select('followee_id').eq('follower_id', userId),
      count('followee_id'),
      count('follower_id'),
    ]).then(([o, l, m, followers, following]) => {
      if (cancelled) return;
      setOwner(o.data);
      setPeople(((l.data ?? []) as unknown as { person: Person | null }[]).flatMap((r) => (r.person ? [r.person] : [])));
      setMine(new Set((m.data ?? []).map((r) => r.followee_id)));
      setCounts({ followers: followers.count ?? 0, following: following.count ?? 0 });
    });
    return () => {
      cancelled = true;
    };
  }, [params.id, tab, userId]);

  const segment = (value: Tab, label: string) => (
    <Pressable
      onPress={() => setTab(value)}
      accessibilityRole="tab"
      accessibilityState={{ selected: tab === value }}
      style={[styles.segment, tab === value && { backgroundColor: theme.paper }]}>
      <ThemedText type="small" style={{ opacity: 1, fontWeight: tab === value ? '600' : '400' }}>
        {label}
      </ThemedText>
    </Pressable>
  );

  return (
    <ThemedView style={styles.flex}>
      <BackHeader title={owner?.username ? `@${owner.username}` : ''} />
      <ScrollView contentContainerStyle={styles.container}>
        <View style={[styles.toggle, { backgroundColor: theme.card }]} accessibilityRole="tablist">
          {segment('followers', `${counts.followers} Followers`)}
          {segment('following', `${counts.following} Following`)}
        </View>

        {people?.length === 0 && (
          <ThemedText type="small">{tab === 'followers' ? 'No followers yet.' : 'Not following anyone yet.'}</ThemedText>
        )}
        {people?.map((p) => (
          <Pressable
            key={p.id}
            onPress={() => router.push({ pathname: '/user/[id]', params: { id: p.id } })}
            accessibilityRole="button"
            style={[styles.row, { borderColor: theme.text + '14' }]}>
            <Avatar name={p.display_name || p.username || ''} size={44} />
            <View style={styles.flex}>
              <ThemedText style={{ fontWeight: '600' }}>{p.display_name || p.username}</ThemedText>
              {p.username && <ThemedText type="small">@{p.username}</ThemedText>}
            </View>
            <FollowButton
              targetId={p.id}
              following={mine.has(p.id)}
              onChange={(f) =>
                setMine((s) => {
                  const next = new Set(s);
                  if (f) next.add(p.id);
                  else next.delete(p.id);
                  return next;
                })
              }
            />
          </Pressable>
        ))}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 4, padding: 20, paddingBottom: 60 },
  toggle: { flexDirection: 'row', padding: 4, borderRadius: 22, marginBottom: 12 },
  segment: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
});
