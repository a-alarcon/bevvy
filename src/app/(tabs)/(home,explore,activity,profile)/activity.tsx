import { router, useFocusEffect } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useCallback, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Pressable } from '@/components/pressable';
import { Avatar } from '@/components/avatar';
import { FollowButton } from '@/components/follow-button';
import { drinkColor, tileFill } from '@/components/sip-card';
import { PinnedTop, TabHeader, useHidingTop } from '@/components/tab-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { SkeletonRows } from '@/components/skeleton';
import { refreshProfile, useProfile } from '@/hooks/use-profile';
import { supabase } from '@/lib/supabase';
import { timeAgo } from '@/lib/time';
import { fonts, useTheme } from '@/theme';

type Person = { username: string | null; display_name: string | null } | null;
type SipRef = { id: string; drink_name: string; drink_type: string; places: { name: string | null } | null };
type Item = {
  key: string;
  kind: 'like' | 'comment' | 'follow' | 'invite' | 'tag';
  at: string;
  userId: string;
  person: Person;
  sip?: SipRef;
  body?: string;
};

const SIP = 'sip:sips!inner(id, drink_name, drink_type, user_id, places(name))';

// shortcut: no grouping ("Steven and 5 others"), no replies-to-your-comments, stamps or list events (later steps),
// and the latest 30 of each kind only.
// shortcut: invites and tags are dated by the sip, so being added in a later edit doesn't count as new; add a table if that matters.
export default function ActivityScreen() {
  const theme = useTheme();
  const top = useHidingTop();
  const { userId, profile } = useProfile();
  const [items, setItems] = useState<Item[] | null>(null);
  const [mine, setMine] = useState<Set<string>>(new Set()); // who I follow, for "Follow back"
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    // Others' likes and comments on my sips, and new followers. "!inner" + the sip filter keeps only my sips.
    const [likes, comments, follows, following, mentions] = await Promise.all([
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
      // Sips that ask you to cross-post them, or tag you.
      supabase
        .from('sips')
        .select('id, user_id, created_at, drink_name, drink_type, places(name), invited, tagged, collab_ids, person:profiles!sips_user_id_fkey(username, display_name)')
        .or(`invited.cs.{${userId}},tagged.cs.{${userId}}`)
        .order('created_at', { ascending: false })
        .limit(30),
    ]);
    setError(likes.error?.message ?? comments.error?.message ?? follows.error?.message ?? mentions.error?.message ?? null);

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
      ...(
        (mentions.data ?? []) as unknown as (SipRef & { user_id: string; created_at: string; person: Person; tagged: string[]; invited: string[]; collab_ids: string[] })[]
      ).flatMap((r) => {
        const kind = r.tagged.includes(userId) ? ('tag' as const) : r.collab_ids.includes(userId) ? null : ('invite' as const);
        return kind ? [{ key: `${kind}-${r.id}`, kind, at: r.created_at, userId: r.user_id, person: r.person, sip: r }] : [];
      }),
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

  async function answer(sip: string, accept: boolean) {
    const { error } = await supabase.rpc('answer_cross_post', { sip, accept });
    if (error) setError(error.message);
    await load(); // accepted or declined, it leaves the list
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
    const text = {
      like: ` liked your ${drink}`,
      comment: ` commented: “${i.body}”`,
      follow: ' started following you',
      invite: ` asked you to cross-post their ${drink}`,
      tag: ` tagged you in their ${drink}`,
    }[i.kind];
    // The small badge on the avatar saying what happened (design p.58).
    const badges: Record<Item['kind'], { icon: SymbolViewProps['name']; color: string }> = {
      like: { icon: { ios: 'heart.fill', android: 'favorite' }, color: theme.pink },
      comment: { icon: { ios: 'bubble.left.fill', android: 'chat_bubble' }, color: theme.primary },
      follow: { icon: { ios: 'person.fill', android: 'person' }, color: theme.drink.matcha },
      invite: { icon: { ios: 'arrow.2.squarepath', android: 'sync' }, color: theme.star },
      tag: { icon: { ios: 'at', android: 'alternate_email' }, color: theme.star },
    };
    const badge = badges[i.kind];
    const open = () =>
      i.sip
        ? router.push({ pathname: i.kind === 'comment' ? '/sip/comments/[id]' : '/sip/[id]', params: { id: i.sip.id } })
        : router.push({ pathname: '/user/[id]', params: { id: i.userId } });

    return (
      <Pressable key={i.key} onPress={open} accessibilityRole="button" style={styles.row}>
        <Pressable
          onPress={() => router.push({ pathname: '/user/[id]', params: { id: i.userId } })}
          accessibilityRole="link"
          accessibilityLabel={`${who}'s profile`}>
          <Avatar name={who} size={44} userId={i.userId} />
          <View style={[styles.badge, { backgroundColor: badge.color, borderColor: theme.card }]}>
            <SymbolView name={badge.icon} size={10} tintColor={theme.onPrimary} />
          </View>
        </Pressable>
        <View style={styles.flex}>
          <ThemedText numberOfLines={3}>
            <ThemedText style={{ fontWeight: '600' }}>{who}</ThemedText>
            {text}
          </ThemedText>
          <ThemedText type="small">{timeAgo(i.at)}</ThemedText>
        </View>
        {i.kind === 'invite' && i.sip ? (
          <View style={styles.answer}>
            <Pressable
              onPress={() => answer(i.sip!.id, true)}
              accessibilityRole="button"
              accessibilityLabel={`Accept ${who}'s cross-post`}
              style={[styles.pill, { backgroundColor: theme.primary }]}>
              <ThemedText type="small" style={{ opacity: 1, fontWeight: '600', color: theme.onPrimary }}>
                Accept
              </ThemedText>
            </Pressable>
            <Pressable
              onPress={() => answer(i.sip!.id, false)}
              accessibilityRole="button"
              accessibilityLabel={`Decline ${who}'s cross-post`}
              hitSlop={8}>
              <ThemedText type="small">Decline</ThemedText>
            </Pressable>
          </View>
        ) : i.kind === 'follow' ? (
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
          i.sip && <View style={[styles.thumb, { ...tileFill(drinkColor(theme, i.sip.drink_type)) }]} />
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
      <PinnedTop top={top}>
        <TabHeader
          title="Activity"
          right={
            fresh.length > 0 && (
              <Pressable onPress={markAllRead} accessibilityRole="button" style={[styles.pill, { backgroundColor: theme.card }]}>
                <ThemedText type="small" style={{ opacity: 1, fontWeight: '600' }}>
                  Mark all read
                </ThemedText>
              </Pressable>
            )
          }
        />
      </PinnedTop>
      <Animated.ScrollView
        {...top.scroll}
        contentContainerStyle={[styles.container, { paddingTop: top.height + 12 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.text} progressViewOffset={top.height} />}>
        {error && (
          <ThemedText type="small" style={{ color: theme.error, opacity: 1 }} accessibilityRole="alert">
            {error}
          </ThemedText>
        )}
        {items === null && !error && <SkeletonRows round />}
        {items?.length === 0 && <ThemedText type="small">Nothing yet. Likes, comments and new followers show up here.</ThemedText>}
        {section('New', fresh, theme.pink + '26')}
        {section('Earlier', earlier, theme.card)}
      </Animated.ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 12, padding: 20, paddingBottom: 120 },
  answer: { alignItems: 'center', gap: 6 },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16 },
  heading: { fontFamily: fonts.serif, fontSize: 22, fontWeight: '600', marginTop: 8 },
  card: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  badge: {
    position: 'absolute',
    right: -3,
    bottom: -3,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumb: { width: 44, height: 44, borderRadius: 10 },
});
