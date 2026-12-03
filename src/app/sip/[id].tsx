import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { BackHeader } from '@/components/back-header';
import { FollowButton } from '@/components/follow-button';
import { FEED_SIP_COLUMNS, drinkColor, type FeedSip } from '@/components/sip-card';
import { ORDER_METHODS, VISIBILITY } from '@/components/sip-form';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useProfile } from '@/hooks/use-profile';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

type Sip = FeedSip & { value: number; ambiance: number | null; visibility: string; order_method: string | null };

const labelOf = (options: readonly { value: string; label: string }[], v: string | null) =>
  options.find((o) => o.value === v)?.label;

// shortcut: no photos, likes, comments, save, share, mute or report yet (plan steps 7, 9, 11, 20, 21).
export default function SipScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { userId } = useProfile();
  const [sip, setSip] = useState<Sip | null>(null);
  const [following, setFollowing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reload on focus so changes from Edit sip show up.
  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      let cancelled = false;
      (async () => {
        const { data, error } = await supabase
          .from('sips')
          .select(`${FEED_SIP_COLUMNS}, value, ambiance, visibility, order_method`)
          .eq('id', id)
          .maybeSingle();
        if (cancelled) return;
        if (error || !data) return setError(error?.message ?? 'This sip was deleted or is private.');
        const s = data as unknown as Sip; // supabase types to-one joins as arrays without generated DB types
        setSip(s);
        const f = await supabase.from('follows').select('followee_id').eq('follower_id', userId).eq('followee_id', s.user_id).maybeSingle();
        if (!cancelled) setFollowing(!!f.data);
      })();
      return () => {
        cancelled = true;
      };
    }, [id, userId]),
  );

  const mine = !!sip && sip.user_id === userId;

  function remove() {
    Alert.alert('Delete this sip?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const { error } = await supabase.from('sips').delete().eq('id', id);
          if (error) Alert.alert('Could not delete', error.message);
          else router.back();
        },
      },
    ]);
  }

  function menu() {
    // Visibility is changed in Edit sip, so the design's separate "Change visibility" item isn't needed yet.
    Alert.alert('Your sip', undefined, [
      { text: 'Edit sip', onPress: () => router.push({ pathname: '/sip/edit/[id]', params: { id } }) },
      { text: 'Delete sip', style: 'destructive', onPress: remove },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  if (!sip) {
    return (
      <ThemedView style={styles.flex}>
        <BackHeader title="Sip" />
        {error && <ThemedText style={styles.pad}>{error}</ThemedText>}
      </ThemedView>
    );
  }

  const who = sip.profiles?.display_name || sip.profiles?.username || 'Someone';
  const rating = (label: string, v: number | null) => (
    <View style={[styles.rating, { backgroundColor: theme.card }]} accessible accessibilityLabel={`${label}: ${v ?? 'not rated'}`}>
      <ThemedText type="small">{label}</ThemedText>
      <ThemedText style={styles.ratingValue}>{v != null ? `★ ${Number(v)}` : '–'}</ThemedText>
    </View>
  );
  const meta = [labelOf(VISIBILITY, sip.visibility), labelOf(ORDER_METHODS, sip.order_method), sip.sipped_on].filter(Boolean);

  return (
    <ThemedView style={styles.flex}>
      <BackHeader
        title="Sip"
        right={
          mine ? (
            <Pressable
              onPress={menu}
              accessibilityRole="button"
              accessibilityLabel="Sip options"
              hitSlop={8}
              style={[styles.circle, { backgroundColor: theme.card }]}>
              <ThemedText style={styles.dots}>•••</ThemedText>
            </Pressable>
          ) : undefined
        }
      />
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.author}>
          <Pressable
            onPress={() => router.push({ pathname: '/user/[id]', params: { id: sip.user_id } })}
            accessibilityRole="link"
            style={[styles.author, styles.flex]}>
            <Avatar name={who} size={40} />
            <View style={styles.flex}>
              <ThemedText style={{ fontWeight: '600' }}>{who}</ThemedText>
              <ThemedText type="small" numberOfLines={1}>
                {[sip.places?.name, sip.places?.area].filter(Boolean).join(', ')}
              </ThemedText>
            </View>
          </Pressable>
          <FollowButton targetId={sip.user_id} following={following} onChange={setFollowing} />
        </View>

        <View style={[styles.hero, { backgroundColor: drinkColor(theme, sip.drink_type) }]}>
          <Pressable
            onPress={() => router.push({ pathname: '/cafe/[id]', params: { id: sip.place_id } })}
            accessibilityRole="link"
            style={[styles.placePill, { backgroundColor: theme.card + 'EE' }]}>
            <ThemedText type="small" style={{ opacity: 1, fontWeight: '600' }}>
              {sip.places?.name ?? 'Cafe'} ›
            </ThemedText>
          </Pressable>
        </View>

        <ThemedText type="title">{sip.drink_name}</ThemedText>
        <View style={styles.ratings}>
          {rating('Taste', sip.taste)}
          {rating('Value', sip.value)}
          {rating('Ambiance', sip.ambiance)}
        </View>
        {sip.notes && <ThemedText>{sip.notes}</ThemedText>}
        <ThemedText type="small">{meta.join(' · ')}</ThemedText>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { padding: 20 },
  container: { gap: 14, padding: 20, paddingTop: 4, paddingBottom: 60 },
  circle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  dots: { fontSize: 12, letterSpacing: 1 },
  author: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hero: { height: 280, borderRadius: 24, padding: 12, justifyContent: 'flex-end' },
  placePill: { alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18 },
  ratings: { flexDirection: 'row', gap: 10 },
  rating: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 16 },
  ratingValue: { fontFamily: fonts.serif, fontSize: 20, fontWeight: '600' },
});
