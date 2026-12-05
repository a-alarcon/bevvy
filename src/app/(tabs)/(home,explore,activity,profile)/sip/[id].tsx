import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable } from '@/components/pressable';
import { Avatar } from '@/components/avatar';
import { BackHeader } from '@/components/back-header';
import { FollowButton } from '@/components/follow-button';
import { LikeButton } from '@/components/like-button';
import { FEED_SIP_COLUMNS, countOf, drinkColor, tileFill, type FeedSip } from '@/components/sip-card';
import { PhotoViewer } from '@/components/photo-viewer';
import { MILKS, ORDER_METHODS, SERVED, VISIBILITY } from '@/components/sip-form';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useProfile } from '@/hooks/use-profile';
import { photoUrl } from '@/lib/photos';
import { showConfirm, showSheet } from '@/components/dialogs';
import { SkeletonPage } from '@/components/skeleton';
import { confirmBlock, openReport } from '@/lib/safety';
import { supabase } from '@/lib/supabase';
import { drinksOf } from '@/lib/reviews';
import { nameOf, usePeople } from '@/lib/people';
import { timeAgo } from '@/lib/time';
import { fonts, useTheme } from '@/theme';

type Sip = FeedSip & {
  invited: string[];
  value: number;
  ambiance: number | null;
  visibility: string;
  order_method: string | null;
  served: string | null;
  milk: string | null;
  sweetness: number | null;
  flavors: string[];
  price: number | null;
};

const labelOf = (options: readonly { value: string; label: string }[], v: string | null) => options.find((o) => o.value === v)?.label;

// shortcut: no share-the-sip link or mute from a single sip (the photo viewer shares photos).
export default function SipScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { userId } = useProfile();
  const [sip, setSip] = useState<Sip | null>(null);
  const [following, setFollowing] = useState(false);
  const [liked, setLiked] = useState(false);
  const [page, setPage] = useState(0);
  const [viewing, setViewing] = useState<number | null>(null); // full-screen photo index
  const heroWidth = useWindowDimensions().width - 40; // screen minus the 20pt side padding
  const [error, setError] = useState<string | null>(null);

  // Reload on focus so changes from Edit sip show up.
  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      let cancelled = false;
      (async () => {
        const { data, error } = await supabase
          .from('sips')
          .select(`${FEED_SIP_COLUMNS}, value, ambiance, visibility, order_method, served, milk, sweetness, flavors, price, invited`)
          .order('created_at', { referencedTable: 'sip_photos' })
          .eq('id', id)
          .maybeSingle();
        if (cancelled) return;
        if (error || !data) return setError(error?.message ?? 'This sip was deleted or is private.');
        const s = data as unknown as Sip; // supabase types to-one joins as arrays without generated DB types
        setSip(s);
        const [f, l] = await Promise.all([
          supabase.from('follows').select('followee_id').eq('follower_id', userId).eq('followee_id', s.user_id).maybeSingle(),
          supabase.from('likes').select('sip_id').eq('user_id', userId).eq('sip_id', s.id).maybeSingle(),
        ]);
        if (cancelled) return;
        setFollowing(!!f.data);
        setLiked(!!l.data);
      })();
      return () => {
        cancelled = true;
      };
    }, [id, userId]),
  );

  const mine = !!sip && sip.user_id === userId;
  const people = usePeople(sip ? [...sip.invited, ...sip.tagged] : []);
  const me = userId ?? '';
  const invitedMe = !!sip && sip.invited.includes(me) && !sip.collab_ids.includes(me);
  const crossedMe = !!sip && sip.collab_ids.includes(me);
  const taggedMe = !!sip && sip.tagged.includes(me);
  const [busy, setBusy] = useState(false);

  // Your answer to a cross-post invite, or taking it off your profile later.
  async function answer(accept: boolean) {
    if (!sip) return;
    setBusy(true);
    const { error } = await supabase.rpc('answer_cross_post', { sip: sip.id, accept });
    setBusy(false);
    if (error) return Alert.alert('Could not save', error.message);
    setSip({
      ...sip,
      collab_ids: accept ? [...sip.collab_ids, me] : sip.collab_ids.filter((x) => x !== me),
      invited: accept ? sip.invited : sip.invited.filter((x) => x !== me),
    });
  }
  async function removeTag() {
    if (!sip) return;
    const { error } = await supabase.rpc('remove_my_tag', { sip: sip.id });
    if (error) return Alert.alert('Could not remove your tag', error.message);
    setSip({ ...sip, tagged: sip.tagged.filter((x) => x !== me) });
  }

  function remove() {
    showConfirm({
      title: 'Delete this sip?',
      message: 'This cannot be undone.',
      confirmLabel: 'Delete sip',
      destructive: true,
      onConfirm: async () => {
        const { error } = await supabase.from('sips').delete().eq('id', id);
        if (error) Alert.alert('Could not delete', error.message);
        else router.back();
      },
    });
  }

  function menu() {
    // Visibility is changed in Edit sip, so the design's separate "Change visibility" item isn't needed yet.
    showSheet([
      { label: 'Edit sip', onPress: () => router.push({ pathname: '/sip/edit/[id]', params: { id } }) },
      { label: 'Delete sip', destructive: true, onPress: remove },
    ]);
  }

  function othersMenu() {
    if (!sip) return;
    const name = sip.profiles?.display_name || sip.profiles?.username || 'this person';
    showSheet([
      ...(crossedMe ? [{ label: 'Remove from my profile', onPress: () => answer(false) }] : []),
      ...(taggedMe ? [{ label: 'Remove my tag', onPress: removeTag }] : []),
      { label: `Block ${name}`, destructive: true, onPress: () => confirmBlock(sip.user_id, name, () => router.back()) },
      { label: 'Report sip', destructive: true, onPress: () => openReport('sip', sip.id, `${sip.drink_name} by ${name}`) },
    ]);
  }

  if (!sip) {
    return (
      <ThemedView style={styles.flex}>
        <BackHeader title="Sip" />
        {error ? <ThemedText style={styles.pad}>{error}</ThemedText> : <SkeletonPage style={styles.pad} />}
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
  // How the first drink was ordered sits under its name; the visit's details sit at the bottom.
  const drinkMeta = [
    sip.price != null && `₱${Number(sip.price)}`,
    labelOf(SERVED, sip.served),
    labelOf(MILKS, sip.milk),
    sip.sweetness != null && `${sip.sweetness}% sweet`,
  ].filter(Boolean);
  const meta = [labelOf(VISIBILITY, sip.visibility), labelOf(ORDER_METHODS, sip.order_method), sip.sipped_on].filter(Boolean);

  return (
    <ThemedView style={styles.flex}>
      <BackHeader
        title="Sip"
        right={
          sip ? (
            <Pressable
              onPress={mine ? menu : othersMenu}
              accessibilityRole="button"
              accessibilityLabel="Sip options"
              hitSlop={8}
              style={[styles.circle, { backgroundColor: theme.card }]}>
              <ThemedText style={styles.dots}>•••</ThemedText>
            </Pressable>
          ) : undefined
        }
      />
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 40 }]}>
        <View style={styles.author}>
          <Pressable
            onPress={() => router.push({ pathname: '/user/[id]', params: { id: sip.user_id } })}
            accessibilityRole="link"
            style={[styles.author, styles.flex]}>
            <Avatar name={who} size={40} userId={sip.user_id} />
            <View style={styles.flex}>
              <ThemedText style={{ fontWeight: '600' }}>{who}</ThemedText>
              <ThemedText type="small" numberOfLines={1}>
                {[[sip.places?.name, sip.places?.area?.split(',')[0]].filter(Boolean).join(', '), sip.created_at && timeAgo(sip.created_at)]
                  .filter(Boolean)
                  .join(' · ')}
              </ThemedText>
            </View>
          </Pressable>
          <FollowButton targetId={sip.user_id} following={following} onChange={setFollowing} />
        </View>

        {/* Friends on this sip: cross-posters, then tagged. Invites not yet answered aren't shown to others. */}
        {[...sip.collab_ids, ...sip.tagged].some((x) => people.has(x)) && (
          <View style={styles.tags}>
            {[...sip.collab_ids.map((x) => ({ id: x, role: 'Cross-posted' })), ...sip.tagged.map((x) => ({ id: x, role: 'With' }))].flatMap(
              ({ id: pid, role }) => {
                const p = people.get(pid);
                return p
                  ? [
                      <Pressable
                        key={pid}
                        onPress={() => router.push({ pathname: '/user/[id]', params: { id: pid } })}
                        accessibilityRole="link"
                        style={[styles.tag, { backgroundColor: theme.text + '10' }]}>
                        <ThemedText type="small" style={{ opacity: 1 }}>
                          {role}{' '}
                          <ThemedText type="small" style={{ opacity: 1, fontWeight: '600' }}>
                            {nameOf(p)}
                          </ThemedText>
                        </ThemedText>
                      </Pressable>,
                    ]
                  : [];
              },
            )}
          </View>
        )}

        {invitedMe && (
          <View style={[styles.invite, { backgroundColor: theme.card }]}>
            <ThemedText>
              <ThemedText style={{ fontWeight: '600' }}>{who}</ThemedText> asked you to cross-post this sip. It will show on your profile
              too.
            </ThemedText>
            <View style={styles.inviteButtons}>
              <Pressable
                onPress={() => answer(true)}
                disabled={busy}
                accessibilityRole="button"
                style={[styles.inviteButton, { backgroundColor: theme.primary }]}>
                <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>Accept</ThemedText>
              </Pressable>
              <Pressable
                onPress={() => answer(false)}
                disabled={busy}
                accessibilityRole="button"
                style={[styles.inviteButton, { backgroundColor: theme.text + '10' }]}>
                <ThemedText style={{ fontWeight: '600' }}>Decline</ThemedText>
              </Pressable>
            </View>
          </View>
        )}

        <View style={[styles.hero, { ...tileFill(drinkColor(theme, sip.drink_type)) }]}>
          {sip.sip_photos.length > 0 && (
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / heroWidth))}
              style={StyleSheet.absoluteFill}>
              {sip.sip_photos.map((p, i) => (
                <Pressable
                  key={p.path}
                  onPress={() => setViewing(i)}
                  accessibilityRole="imagebutton"
                  accessibilityLabel={`Photo ${i + 1} of ${sip.sip_photos.length}`}
                  accessibilityHint="Opens full screen"
                  style={{ width: heroWidth, height: '100%' }}>
                  <Image source={{ uri: photoUrl(p.path) }} style={styles.flex} contentFit="cover" />
                </Pressable>
              ))}
            </ScrollView>
          )}
          {sip.sip_photos.length > 1 && (
            <View style={[styles.counter, { backgroundColor: theme.card + 'EE' }]}>
              <ThemedText type="small" style={{ opacity: 1 }}>
                {page + 1} / {sip.sip_photos.length}
              </ThemedText>
            </View>
          )}
          <Pressable
            onPress={() => router.push({ pathname: '/cafe/[id]', params: { id: sip.place_id } })}
            accessibilityRole="link"
            style={[styles.placePill, { backgroundColor: theme.card + 'EE' }]}>
            <ThemedText type="small" style={{ opacity: 1, fontWeight: '600' }}>
              {sip.places?.name ?? 'Cafe'} ›
            </ThemedText>
          </Pressable>
        </View>
        {sip.sip_photos.length > 1 && (
          <View style={styles.dotsRow} accessible={false}>
            {sip.sip_photos.map((p, i) => (
              <View key={p.path} style={[styles.dot, { backgroundColor: theme.text, opacity: i === page ? 0.8 : 0.2 }]} />
            ))}
          </View>
        )}
        <PhotoViewer
          paths={sip.sip_photos.map((p) => p.path)}
          start={viewing}
          onClose={() => setViewing(null)}
          author={who}
          authorId={sip.user_id}
          caption={[sip.drink_name, sip.places?.name].filter(Boolean).join(' · ')}
          likes={countOf(sip.likes)}
        />

        <View style={styles.titleRow}>
          <Pressable
            onPress={() => router.push({ pathname: '/drink/[name]', params: { name: sip.drink_name.trim() } })}
            accessibilityRole="link"
            accessibilityHint="Opens the drink's page"
            style={styles.flex}>
            <ThemedText style={styles.title}>
              {sip.drink_name}
              <ThemedText style={styles.chevron}> ›</ThemedText>
            </ThemedText>
          </Pressable>
          <ThemedText style={{ color: theme.star, fontSize: 18, letterSpacing: 1 }} accessibilityLabel={`${sip.taste} stars`}>
            {'★'.repeat(Math.round(Number(sip.taste)))}
          </ThemedText>
        </View>
        <View style={styles.ratings}>
          {rating('Taste', sip.taste)}
          {rating('Value', sip.value)}
          {rating('Ambiance', sip.ambiance)}
        </View>
        {drinkMeta.length > 0 && <ThemedText type="small">{drinkMeta.join(' · ')}</ThemedText>}
        {sip.flavors.length > 0 && (
          <View style={styles.tags}>
            {sip.flavors.map((f) => (
              <View key={f} style={[styles.tag, { backgroundColor: theme.text + '10' }]}>
                <ThemedText type="small" style={{ opacity: 1 }}>
                  {f}
                </ThemedText>
              </View>
            ))}
          </View>
        )}
        {sip.notes && <ThemedText>{sip.notes}</ThemedText>}

        {/* More drinks in this post: their own section when each was rated, else one line under the shared review. */}
        {sip.per_drink
          ? drinksOf(sip)
              .slice(1)
              .map((d, i) => (
                <View key={i} style={[styles.drinkSection, { backgroundColor: theme.card }]}>
                  <View style={styles.titleRow}>
                    <Pressable
                      onPress={() => router.push({ pathname: '/drink/[name]', params: { name: d.drink_name.trim() } })}
                      accessibilityRole="link"
                      style={styles.flex}>
                      <ThemedText style={styles.subtitle}>
                        {d.drink_name}
                        <ThemedText style={styles.chevron}> ›</ThemedText>
                      </ThemedText>
                    </Pressable>
                    <ThemedText style={{ color: theme.star, letterSpacing: 1 }} accessibilityLabel={`${d.taste} stars`}>
                      {'★'.repeat(Math.round(d.taste))}
                    </ThemedText>
                  </View>
                  <ThemedText type="small">
                    {[
                      `Taste ★ ${d.taste}`,
                      `Value ★ ${d.value}`,
                      d.price != null && `₱${Number(d.price)}`,
                      labelOf(SERVED, d.served),
                      labelOf(MILKS, d.milk),
                      d.sweetness != null && `${d.sweetness}% sweet`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </ThemedText>
                  {!!d.flavors?.length && (
                    <View style={styles.tags}>
                      {d.flavors.map((f) => (
                        <View key={f} style={[styles.tag, { backgroundColor: theme.text + '10' }]}>
                          <ThemedText type="small" style={{ opacity: 1 }}>
                            {f}
                          </ThemedText>
                        </View>
                      ))}
                    </View>
                  )}
                  {d.notes && <ThemedText>{d.notes}</ThemedText>}
                </View>
              ))
          : sip.extra_drinks.length > 0 && (
              <View style={styles.tags}>
                <ThemedText type="small">Also had</ThemedText>
                {sip.extra_drinks.map((d, i) => (
                  <Pressable
                    key={i}
                    onPress={() => router.push({ pathname: '/drink/[name]', params: { name: d.drink_name.trim() } })}
                    accessibilityRole="link"
                    style={[styles.tag, { backgroundColor: theme.text + '10' }]}>
                    <ThemedText type="small" style={{ opacity: 1, fontWeight: '600' }}>
                      {d.drink_name} ›
                    </ThemedText>
                  </Pressable>
                ))}
              </View>
            )}
        <ThemedText type="small">{meta.join(' · ')}</ThemedText>

        <View style={[styles.actions, { borderColor: theme.text + '1A' }]}>
          <LikeButton key={`${liked}-${countOf(sip.likes)}`} sipId={sip.id} liked={liked} count={countOf(sip.likes)} />
          <Pressable
            onPress={() => router.push({ pathname: '/sip/comments/[id]', params: { id: sip.id } })}
            accessibilityRole="button"
            accessibilityLabel={`Comments, ${countOf(sip.comments)}`}
            hitSlop={8}
            style={styles.action}>
            <ThemedText style={{ fontSize: 16 }}>💬</ThemedText>
            <ThemedText type="small" style={{ opacity: 1 }}>
              {countOf(sip.comments)} {countOf(sip.comments) === 1 ? 'comment' : 'comments'}
            </ThemedText>
          </Pressable>
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { padding: 20 },
  container: { gap: 14, padding: 20, paddingTop: 4 },
  circle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  dots: { fontSize: 12, letterSpacing: 1 },
  author: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hero: { height: 340, borderRadius: 24, padding: 12, justifyContent: 'flex-end', overflow: 'hidden' },
  counter: { position: 'absolute', top: 12, right: 12, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  placePill: { alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18 },
  ratings: { flexDirection: 'row', gap: 10 },
  dotsRow: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: -4 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontFamily: fonts.serif, fontSize: 30, lineHeight: 36, fontWeight: '700' },
  chevron: { fontFamily: fonts.serif, fontSize: 24, opacity: 0.4 },
  subtitle: { fontFamily: fonts.serif, fontSize: 22, lineHeight: 28, fontWeight: '700' },
  invite: { borderRadius: 20, padding: 16, gap: 12 },
  inviteButtons: { flexDirection: 'row', gap: 10 },
  inviteButton: { flex: 1, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  drinkSection: { borderRadius: 20, padding: 16, gap: 6 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14 },
  rating: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 16 },
  ratingValue: { fontFamily: fonts.serif, fontSize: 20, fontWeight: '600' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 24, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32 },
});
