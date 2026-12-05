import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable } from '@/components/pressable';
import { Avatar } from '@/components/avatar';
import { BackHeader } from '@/components/back-header';
import { showConfirm } from '@/components/dialogs';
import { FollowButton } from '@/components/follow-button';
import { Segmented } from '@/components/segmented';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { SkeletonRows } from '@/components/skeleton';
import { useProfile } from '@/hooks/use-profile';
import { loadPeople, nameOf } from '@/lib/people';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

type Person = { id: string; username: string | null; display_name: string | null };
type Tab = 'followers' | 'following';

// shortcut: search filters the first 200 people only. Add paging and a server search when someone has more.
export default function FollowsScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string; tab?: Tab }>();
  const theme = useTheme();
  const { userId } = useProfile();
  const [tab, setTab] = useState<Tab>(params.tab === 'following' ? 'following' : 'followers');
  const [owner, setOwner] = useState<Person | null>(null);
  const [people, setPeople] = useState<Person[] | null>(null);
  const [counts, setCounts] = useState({ followers: 0, following: 0 });
  const [mine, setMine] = useState<Set<string>>(new Set()); // who I follow, for the buttons
  const [query, setQuery] = useState('');
  const [followedBy, setFollowedBy] = useState<Map<string, string[]>>(new Map()); // person -> names of people you follow who follow them
  const myFollowers = tab === 'followers' && params.id === userId;

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    const count = (column: string) => supabase.from('follows').select('*', { count: 'exact', head: true }).eq(column, params.id);
    // Followers of X = rows where X is the followee; show the follower's profile (and the reverse).
    const list =
      tab === 'followers'
        ? supabase
            .from('follows')
            .select('person:profiles!follows_follower_id_fkey(id, username, display_name)')
            .eq('followee_id', params.id)
        : supabase
            .from('follows')
            .select('person:profiles!follows_followee_id_fkey(id, username, display_name)')
            .eq('follower_id', params.id);
    Promise.all([
      supabase.from('profiles').select('id, username, display_name').eq('id', params.id).single(),
      list.order('created_at', { ascending: false }).limit(200),
      supabase.from('follows').select('followee_id').eq('follower_id', userId),
      count('followee_id'),
      count('follower_id'),
    ]).then(async ([o, l, m, followers, following]) => {
      if (cancelled) return;
      const found = ((l.data ?? []) as unknown as { person: Person | null }[]).flatMap((r) => (r.person ? [r.person] : []));
      const myFollows = (m.data ?? []).map((r) => r.followee_id as string);
      setOwner(o.data);
      setPeople(found);
      setMine(new Set(myFollows));
      setCounts({ followers: followers.count ?? 0, following: following.count ?? 0 });

      // "Followed by Jed and 2 others" (design p.81): people you follow who also follow each person here.
      const ids = found.map((p) => p.id).filter((id) => id !== userId);
      if (!ids.length || !myFollows.length) return setFollowedBy(new Map());
      const { data } = await supabase
        .from('follows')
        .select('follower_id, followee_id')
        .in('followee_id', ids)
        .in('follower_id', myFollows);
      const rows = (data ?? []).filter((r) => r.follower_id !== r.followee_id);
      const names = await loadPeople([...new Set(rows.map((r) => r.follower_id as string))]);
      const by = new Map<string, string[]>();
      for (const r of rows) {
        const who = names.get(r.follower_id);
        if (who) by.set(r.followee_id, [...(by.get(r.followee_id) ?? []), nameOf(who)]);
      }
      if (!cancelled) setFollowedBy(by);
    });
    return () => {
      cancelled = true;
    };
  }, [params.id, tab, userId]);

  // Remove follower (design p.83). They aren't told; they can follow again unless you block them.
  function remove(p: Person) {
    const name = p.display_name || p.username || 'them';
    showConfirm({
      title: `Remove ${name}?`,
      message: "They won't be told. They'll stop seeing your mutuals-only sips.",
      confirmLabel: 'Remove follower',
      destructive: true,
      onConfirm: async () => {
        const { error } = await supabase.from('follows').delete().eq('follower_id', p.id).eq('followee_id', params.id);
        if (error) return Alert.alert('Could not remove', error.message);
        setPeople((list) => list?.filter((x) => x.id !== p.id) ?? null);
        setCounts((c) => ({ ...c, followers: Math.max(0, c.followers - 1) }));
      },
    });
  }

  const q = query.trim().toLowerCase().replace(/^@/, '');
  const shown = q ? people?.filter((p) => [p.username, p.display_name].some((s) => s?.toLowerCase().includes(q))) : people;

  return (
    <ThemedView style={styles.flex}>
      <BackHeader title={owner?.username ? `@${owner.username}` : ''} />
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 40 }]}>
        <Segmented
          options={[
            { value: 'followers', label: `${counts.followers} Followers` },
            { value: 'following', label: `${counts.following} Following` },
          ]}
          value={tab}
          onChange={(v) => v && setTab(v)}
          style={{ marginBottom: 8 }}
        />
        <View style={[styles.search, { backgroundColor: theme.text + '0D' }]}>
          <SymbolView name={{ ios: 'magnifyingglass', android: 'search' }} size={18} tintColor={theme.text + '88'} />
          <TextInput
            style={[styles.input, { color: theme.text }]}
            value={query}
            onChangeText={setQuery}
            placeholder="Search"
            placeholderTextColor={theme.text + '66'}
            autoCapitalize="none"
            autoCorrect={false}
            clearButtonMode="while-editing"
            returnKeyType="search"
            accessibilityLabel={`Search ${tab}`}
          />
        </View>

        {people === null && <SkeletonRows round />}
        {people?.length === 0 && (
          <ThemedText type="small">{tab === 'followers' ? 'No followers yet.' : 'Not following anyone yet.'}</ThemedText>
        )}
        {!!q && shown?.length === 0 && <ThemedText type="small">No one by that name.</ThemedText>}
        {shown?.map((p) => (
          <Pressable
            key={p.id}
            onPress={() => router.push({ pathname: '/user/[id]', params: { id: p.id } })}
            accessibilityRole="button"
            style={[styles.row, { borderColor: theme.text + '14' }]}>
            <Avatar name={p.display_name || p.username || ''} size={44} userId={p.id} />
            <View style={styles.flex}>
              <ThemedText style={{ fontWeight: '600' }}>{p.display_name || p.username}</ThemedText>
              {p.username && <ThemedText type="small">@{p.username}</ThemedText>}
              {!!followedBy.get(p.id)?.length && (
                <ThemedText type="small" numberOfLines={1} style={{ fontSize: 12 }}>
                  {followedText(followedBy.get(p.id)!)}
                </ThemedText>
              )}
            </View>
            {myFollowers ? (
              <Pressable
                onPress={() => remove(p)}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${p.display_name || p.username} as a follower`}
                style={[styles.remove, { backgroundColor: theme.text + '14' }]}>
                <ThemedText type="small" style={{ opacity: 1, fontWeight: '600' }}>
                  Remove
                </ThemedText>
              </Pressable>
            ) : (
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
            )}
          </Pressable>
        ))}
      </ScrollView>
    </ThemedView>
  );
}

/** "Followed by Jed", "Followed by Jed and Mia", "Followed by Jed and 2 others". */
function followedText(names: string[]) {
  if (names.length === 1) return `Followed by ${names[0]}`;
  if (names.length === 2) return `Followed by ${names[0]} and ${names[1]}`;
  return `Followed by ${names[0]} and ${names.length - 1} others`;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 4, padding: 20 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 22, paddingHorizontal: 14, marginBottom: 8 },
  input: { flex: 1, height: 44, fontFamily: fonts.sans, fontSize: 16, padding: 0 },
  // Same size as FollowButton, so rows line up whichever button they show.
  remove: { minWidth: 96, minHeight: 36, paddingHorizontal: 16, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
});
