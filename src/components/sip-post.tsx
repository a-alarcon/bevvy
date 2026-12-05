import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { LikeButton } from '@/components/like-button';
import { Pressable } from '@/components/pressable';
import { countOf, drinkColor, tileFill, type FeedSip } from '@/components/sip-card';
import { ThemedText } from '@/components/themed-text';
import { namesText, usePeople } from '@/lib/people';
import { photoUrl } from '@/lib/photos';
import { drinksOf, drinksText } from '@/lib/reviews';
import { timeAgo } from '@/lib/time';
import { fonts, useRaised, useTheme } from '@/theme';

/** A sip as a post in the Following tab (design p.11): who logged it, the photo, the drink with stars, flavors, likes and comments. */
export function SipPost({ sip, liked }: { sip: FeedSip; liked: boolean }) {
  const theme = useTheme();
  const raised = useRaised();
  const who = sip.profiles?.display_name || sip.profiles?.username || 'Someone';
  const where = [sip.places?.name, sip.places?.area?.split(',')[0]].filter(Boolean).join(', ');
  const photo = sip.sip_photos?.[0]?.path;
  const open = () => router.push({ pathname: '/sip/[id]', params: { id: sip.id } });
  const comments = countOf(sip.comments);
  const drinks = drinksOf(sip);
  // ?? []: feeds saved on the phone before friends existed don't have these.
  const collabIds = sip.collab_ids ?? [];
  const taggedIds = sip.tagged ?? [];
  const people = usePeople([...collabIds, ...taggedIds]);
  const pick = (ids: string[]) => ids.flatMap((id) => people.get(id) ?? []);
  const crossed = namesText(pick(collabIds)); // cross-posted: named as posters
  const withText = namesText(pick(taggedIds));
  const stars = (taste: number) => (
    <ThemedText style={{ color: theme.star, letterSpacing: 1 }} accessibilityLabel={`${taste} stars`}>
      {'★'.repeat(Math.round(taste))}
    </ThemedText>
  );

  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={`${who}${crossed ? ` & ${crossed}` : ''} logged ${drinksText(sip)}${withText ? ` with ${withText}` : ''}`}
      style={[styles.card, raised]}>
      <Pressable
        onPress={() => router.push({ pathname: '/user/[id]', params: { id: sip.user_id } })}
        accessibilityRole="link"
        style={styles.header}>
        <Avatar name={who} size={36} userId={sip.user_id} />
        <View style={styles.flex}>
          <ThemedText numberOfLines={1}>
            <ThemedText style={{ fontWeight: '600' }}>{who}</ThemedText>
            {crossed && (
              <>
                {' & '}
                <ThemedText style={{ fontWeight: '600' }}>{crossed}</ThemedText>
              </>
            )}{' '}
            logged {drinks.length > 1 ? `${drinks.length} drinks` : 'a drink'}
          </ThemedText>
          <ThemedText type="small" numberOfLines={1}>
            {[withText && `with ${withText}`, where, sip.created_at && timeAgo(sip.created_at)].filter(Boolean).join(' · ')}
          </ThemedText>
        </View>
      </Pressable>

      <View style={[styles.tile, tileFill(drinkColor(theme, sip.drink_type))]}>
        {photo && <Image source={{ uri: photoUrl(photo) }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />}
      </View>

      <View style={styles.body}>
        {sip.per_drink ? (
          // A section per drink, each with its own stars and words.
          drinks.map((d, i) => (
            <View key={i} style={[styles.text, i > 0 && [styles.divided, { borderColor: theme.text + '1A' }]]}>
              <View style={styles.titleRow}>
                <ThemedText style={styles.drink} numberOfLines={1}>
                  {d.drink_name}
                </ThemedText>
                {stars(d.taste)}
              </View>
              {!!d.notes && (
                <ThemedText type="small" style={styles.notes} numberOfLines={3}>
                  {d.notes}
                </ThemedText>
              )}
            </View>
          ))
        ) : (
          <View style={styles.text}>
            <View style={styles.titleRow}>
              <ThemedText style={styles.drink} numberOfLines={2}>
                {drinksText(sip)}
              </ThemedText>
              {stars(Number(sip.taste))}
            </View>
            {!!sip.notes && (
              <ThemedText type="small" style={styles.notes} numberOfLines={3}>
                {sip.notes}
              </ThemedText>
            )}
          </View>
        )}

        {!!sip.flavors?.length && (
          <View style={styles.chips}>
            {sip.flavors.slice(0, 4).map((f) => (
              <View key={f} style={[styles.chip, { backgroundColor: theme.text + '10' }]}>
                <ThemedText type="small" style={{ opacity: 0.85 }}>
                  {f}
                </ThemedText>
              </View>
            ))}
          </View>
        )}

        <View style={styles.footer}>
          <LikeButton key={`${liked}-${countOf(sip.likes)}`} sipId={sip.id} liked={liked} count={countOf(sip.likes)} />
          <Pressable
            onPress={() => router.push({ pathname: '/sip/comments/[id]', params: { id: sip.id } })}
            accessibilityRole="button"
            hitSlop={8}>
            <ThemedText type="small">
              {comments} {comments === 1 ? 'comment' : 'comments'}
            </ThemedText>
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  // One spacing scale: 12 between blocks, 4 between a title and its words, 4 side inset for everything but the photo.
  card: { borderRadius: 24, padding: 12, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4 },
  tile: { height: 190, borderRadius: 12, overflow: 'hidden' }, // card radius 24 minus its 12 padding, so the corners run parallel
  body: { gap: 12, paddingHorizontal: 4 },
  text: { gap: 4 },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  drink: { flex: 1, fontFamily: fonts.serif, fontSize: 20, lineHeight: 26, fontWeight: '700' },
  notes: { opacity: 0.85 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 16 },
});
