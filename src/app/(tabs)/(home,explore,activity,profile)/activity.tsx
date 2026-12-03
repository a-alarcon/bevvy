import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable } from '@/components/pressable';
import { Avatar } from '@/components/avatar';
import { FollowButton } from '@/components/follow-button';
import { drinkColor } from '@/components/sip-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { refreshProfile, useProfile } from '@/hooks/use-profile';
import { supabase } from '@/lib/supabase';
import { timeAgo } from '@/lib/time';
import { fonts, useTheme } from '@/theme';

type Person = { username: string | null; display_name: string | null } | null;
type SipRef = { id: string; drink_name: string; drink_type: string; places: { name: string | null } | null };
type Item = {
  key: string;
  kind: 'like' | 'comment' | 'follow';
  at: string;
  userId: string;
  person: Person;
  sip?: SipRef;
  body?: string;
};

const SIP = 'sip:sips!inner(id, drink_name, drink_type, user_id, places(name))';

// shortcut: no grouping ("Steven and 5 others"), no replies-to-your-comments, stamps or list events (later steps),
// and the latest 30 of each kind only.
export default function ActivityScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { userId, profile } = useProfile();
  const [items, setItems] = useState<Item[] | null>(null);
  const [mine, setMine] = useState<Set<string>>(new Set()); // who I follow, for "Follow back"
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    // Others' likes and comments on my sips, and new followers. "!inner" + the sip filter keeps only my sips.
    const [likes, comments, follows, following] = await Promise.all([
      supabase
        .from('likes')
        .select(`sip_id, user_id, created_at, person:profiles!likes_user_id_fkey(username, display_name), ${SIP}`)
        .eq('sip.user_id', userId)
        .neq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(30),
      supabase
        .from('comments')
        .select(`id, user_id, body, created_at, person:profiles!comments_user_id_fkey(username, display_name), ${SIP}`)
        .eq('sip.user_id', userId)
        .neq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(30),
      supabase
        .from('follows')
        .select('follower_id, created_at, person:profiles!follows_follower_id_fkey(username, display_name)')
        .eq('followee_id', userId)
        .order('created_at', { ascending: false })
        .limit(30),
      supabase.from('follows').select('followee_id').eq('follower_id', userId),
    ]);
    setError(likes.error?.message ?? comments.error?.message ?? follows.error?.message ?? null);

    // Supabase types to-one joins as arrays without generated DB types; they are single objects at runtime.
    type Row = { user_id: string; created_at: string; person: Person; sip: SipRef };
    const all: Item[] = [
      ...((likes.data ?? []) as unknown as (Row & { sip_id: string })[]).map((r) => ({
        key: `like-${r.sip_id}-${r.user_id}`,
        kind: 'like' as const,
        at: r.created_at,
        userId: r.user_id,
        person: r.person,
        sip: r.sip,
      })),
      ...((comments.data ?? []) as unknown as (Row & { id: string; body: string })[]).map((r) => ({
        key: `comment-${r.id}`,
        kind: 'comment' as const,
        at: r.created_at,
        userId: r.user_id,
        person: r.person,
        sip: r.sip,
        body: r.body,
      })),
      ...((follows.data ?? []) as unknown as { follower_id: string; created_at: string; person: Person }[]).map((r) => ({
        key: `follow-${r.follower_id}`,
        kind: 'follow' as const,
        at: r.created_at,
        userId: r.follower_id,
        person: r.person,
      })),
    ];
    setItems(all.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 50));
    setMine(new Set((following.data ?? []).map((f) => f.followee_id)));
  }, [userId]);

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

  async function markAllRead() {
    if (!userId) return;
    await supabase.from('profiles').update({ activity_read_at: new Date().toISOString() }).eq('id', userId);
    await refreshProfile(); // moves everything into "Earlier"
  }

  const readAt = Date.parse(profile?.activity_read_at ?? '') || 0;
  const fresh = items?.filter((i) => Date.parse(i.at) > readAt) ?? [];
  const earlier = items?.filter((i) => Date.parse(i.at) <= readAt) ?? [];

  const row = (i: Item) => {
    const who = i.person?.display_name || i.person?.username || 'Someone';
    const drink = i.sip ? `${i.sip.drink_name}${i.sip.places?.name ? ` at ${i.sip.places.name}` : ''}` : '';
    const text =
      i.kind === 'like' ? ` liked your ${drink}` : i.kind === 'comment' ? ` commented: “${i.body}”` : ' started following you';
    const open = () =>
      i.sip
        ? router.push({ pathname: i.kind === 'comment' ? '/sip/comments/[id]' : '/sip/[id]', params: { id: i.sip.id } })
        : router.push({ pathname: '/user/[id]', params: { id: i.userId } });

    return (
      <Pressable key={i.key} onPress={open} accessibilityRole="button" style={styles.row}>
        <Pressable onPress={() => router.push({ pathname: '/user/[id]', params: { id: i.userId } })} accessibilityRole="link" accessibilityLabel={`${who}'s profile`}>
          <Avatar name={who} size={44} />
        </Pressable>
        <View style={styles.flex}>
          <ThemedText numberOfLines={3}>
            <ThemedText style={{ fontWeight: '600' }}>{who}</ThemedText>
            {text}
          </ThemedText>
          <ThemedText type="small">{timeAgo(i.at)}</ThemedText>
        </View>
        {i.kind === 'follow' ? (
          <FollowButton
            targetId={i.userId}
            following={mine.has(i.userId)}
            onChange={(f) =>
              setMine((s) => {
                const next = new Set(s);
                if (f) next.add(i.userId);
                else next.delete(i.userId);
                return next;
              })
            }
          />
        ) : (
          i.sip && <View style={[styles.thumb, { backgroundColor: drinkColor(theme, i.sip.drink_type) }]} />
        )}
      </Pressable>
    );
  };

  const section = (title: string, list: Item[], tint: string) =>
    list.length > 0 && (
      <>
        <ThemedText style={styles.heading}>{title}</ThemedText>
        <View style={[styles.card, { backgroundColor: tint }]}>{list.map(row)}</View>
      </>
    );

  return (
    <ThemedView style={styles.flex}>
      <ScrollView
        contentContainerStyle={[styles.container, { paddingTop: insets.top + 8 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.text} />}>
        <View style={styles.top}>
          <ThemedText type="title">Activity</ThemedText>
          {fresh.length > 0 && (
            <Pressable onPress={markAllRead} accessibilityRole="button" style={[styles.pill, { backgroundColor: theme.card }]}>
              <ThemedText type="small" style={{ opacity: 1, fontWeight: '600' }}>
                Mark all read
              </ThemedText>
            </Pressable>
          )}
        </View>

        {error && (
          <ThemedText type="small" style={{ color: theme.error, opacity: 1 }} accessibilityRole="alert">
            {error}
          </ThemedText>
        )}
        {items?.length === 0 && (
          <ThemedText type="small">Nothing yet. Likes, comments and new followers show up here.</ThemedText>
        )}
        {section('New', fresh, theme.pink + '26')}
        {section('Earlier', earlier, theme.card)}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 12, padding: 20, paddingBottom: 120 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16 },
  heading: { fontFamily: fonts.serif, fontSize: 22, fontWeight: '600', marginTop: 8 },
  card: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  thumb: { width: 44, height: 44, borderRadius: 10 },
});
