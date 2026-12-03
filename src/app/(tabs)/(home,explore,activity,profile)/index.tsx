import { router, useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable } from '@/components/pressable';
import { FEED_SIP_COLUMNS, SipCard, type FeedSip } from '@/components/sip-card';
import { TabHeader } from '@/components/tab-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useProfile } from '@/hooks/use-profile';
import 'expo-sqlite/localStorage/install';

import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

type Tab = 'following' | 'feed';
type Saved = { sips: FeedSip[]; liked: string[] };

// The last feed that loaded, per tab, shown when offline (design p.55).
const cacheKey = (tab: Tab, userId: string) => `bevvy.feed.${userId}.${tab}`;
function savedFeed(tab: Tab, userId: string): Saved | null {
  try {
    return JSON.parse(localStorage.getItem(cacheKey(tab, userId)) ?? 'null');
  } catch {
    return null;
  }
}

// shortcut: no Featured tab (needs events and suggestions, plan steps 15 and 19), no drink filter chips,
// and only the latest 30 sips; add paging when feeds get long.
export default function HomeScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { userId } = useProfile();
  const [tab, setTab] = useState<Tab>('following');
  const [sips, setSips] = useState<FeedSip[] | null>(null);
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    let query = supabase
      .from('sips')
      .select(FEED_SIP_COLUMNS)
      .order('created_at', { ascending: false })
      .order('created_at', { referencedTable: 'sip_photos' })
      .limit(30);
    // Couldn't reach Bevvy (offline): keep showing the saved feed instead of an empty one.
    const showSaved = () => {
      const saved = savedFeed(tab, userId);
      if (!saved) return false;
      setSips(saved.sips);
      setLiked(new Set(saved.liked));
      setError(null);
      return true;
    };
    if (tab === 'following') {
      // shortcut: sends the whole followee list in the URL; fine for a few hundred follows, use a database view beyond that.
      const { data, error: followsError } = await supabase.from('follows').select('followee_id').eq('follower_id', userId);
      if (followsError && showSaved()) return;
      const ids = (data ?? []).map((f) => f.followee_id);
      if (ids.length === 0) {
        setSips([]);
        return;
      }
      query = query.in('user_id', ids);
    } else {
      // RLS already limits this to public sips, mutuals' sips and your own; keep your private ones out of the Feed.
      query = query.neq('visibility', 'private');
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
    if (!error && !mine.error)
      localStorage.setItem(cacheKey(tab, userId), JSON.stringify({ sips: rows, liked: (mine.data ?? []).map((l) => l.sip_id) }));
  }, [tab, userId]);

  // Reload when the tab opens or the Following/Feed switch changes.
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

  const segment = (value: Tab, label: string) => (
    <Pressable
      onPress={() => {
        setSips(null);
        setTab(value);
      }}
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
      <ScrollView
        contentContainerStyle={[styles.container, { paddingTop: insets.top + 8 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.text} />}>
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
              <SymbolView name={{ ios: 'magnifyingglass', android: 'search' }} size={22} tintColor={theme.text} />
            </Pressable>
          }
        />

        <View style={[styles.toggle, { backgroundColor: theme.card }]} accessibilityRole="tablist">
          {segment('following', 'Following')}
          {segment('feed', 'Feed')}
        </View>

        {error && (
          <ThemedText type="small" style={{ color: theme.error, opacity: 1 }} accessibilityRole="alert">
            {error}
          </ThemedText>
        )}

        {sips?.length === 0 &&
          (tab === 'following' ? (
            <View style={[styles.empty, { backgroundColor: theme.card }]}>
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
                <Pressable onPress={() => setTab('feed')} accessibilityRole="button" style={[styles.button, { backgroundColor: theme.bg }]}>
                  <ThemedText style={{ fontWeight: '600' }}>Browse Feed</ThemedText>
                </Pressable>
              </View>
            </View>
          ) : (
            <ThemedText type="small">No sips yet. Be the first: tap Log.</ThemedText>
          ))}

        {sips?.map((s) => (
          <SipCard key={s.id} sip={s} liked={liked.has(s.id)} />
        ))}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 14, padding: 20, paddingBottom: 120 },
  circle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  toggle: { flexDirection: 'row', padding: 4, borderRadius: 999 },
  segment: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 999 },
  empty: { alignItems: 'center', gap: 10, padding: 24, borderRadius: 24 },
  emptyTitle: { fontFamily: fonts.serif, fontSize: 24, lineHeight: 30, fontWeight: '600' },
  center: { textAlign: 'center' },
  emptyButtons: { flexDirection: 'row', gap: 10, marginTop: 6 },
  button: { flex: 1, minHeight: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
});
