import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { LikeButton } from '@/components/like-button';
import { Pressable } from '@/components/pressable';
import { countOf, drinkColor, tileFill, type FeedSip } from '@/components/sip-card';
import { ThemedText } from '@/components/themed-text';
import { photoUrl } from '@/lib/photos';
import { timeAgo } from '@/lib/time';
import { fonts, useTheme } from '@/theme';

/** A sip as a post in the Following tab (design p.11): who logged it, the photo, the drink with stars, flavors, likes and comments. */
export function SipPost({ sip, liked }: { sip: FeedSip; liked: boolean }) {
  const theme = useTheme();
  const who = sip.profiles?.display_name || sip.profiles?.username || 'Someone';
  const where = [sip.places?.name, sip.places?.area?.split(',')[0]].filter(Boolean).join(', ');
  const photo = sip.sip_photos?.[0]?.path;
  const open = () => router.push({ pathname: '/sip/[id]', params: { id: sip.id } });
  const comments = countOf(sip.comments);

  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={`${who} logged ${sip.drink_name}`}
      style={[styles.card, { backgroundColor: theme.card }]}>
      <Pressable
        onPress={() => router.push({ pathname: '/user/[id]', params: { id: sip.user_id } })}
        accessibilityRole="link"
        style={styles.header}>
        <Avatar name={who} size={36} />
        <View style={styles.flex}>
          <ThemedText numberOfLines={1}>
            <ThemedText style={{ fontWeight: '600' }}>{who}</ThemedText> logged a drink
          </ThemedText>
          <ThemedText type="small" numberOfLines={1}>
            {[where, sip.created_at && timeAgo(sip.created_at)].filter(Boolean).join(' · ')}
          </ThemedText>
        </View>
      </Pressable>

      <View style={[styles.tile, tileFill(drinkColor(theme, sip.drink_type))]}>
        {photo && <Image source={{ uri: photoUrl(photo) }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />}
        {!photo && sip.notes && (
          <ThemedText style={[styles.quote, { color: theme.onDrink }]} numberOfLines={3}>
            “{sip.notes}”
          </ThemedText>
        )}
        <ThemedText type="small" style={[styles.tileLabel, { color: theme.onDrink }]} numberOfLines={1}>
          {sip.drink_name}
        </ThemedText>
      </View>

      <View style={styles.titleRow}>
        <ThemedText style={styles.drink} numberOfLines={1}>
          {sip.drink_name}
        </ThemedText>
        <ThemedText style={{ color: theme.star, letterSpacing: 1 }} accessibilityLabel={`${sip.taste} stars`}>
          {'★'.repeat(Math.round(Number(sip.taste)))}
        </ThemedText>
      </View>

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
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { borderRadius: 24, padding: 12, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tile: { height: 190, borderRadius: 12, overflow: 'hidden', padding: 12, justifyContent: 'flex-end' }, // card radius 24 minus its 12 padding, so the corners run parallel
  quote: { fontSize: 17, lineHeight: 23, marginBottom: 'auto' },
  tileLabel: { opacity: 0.9, fontWeight: '600' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 2 },
  drink: { flex: 1, fontFamily: fonts.serif, fontSize: 20, lineHeight: 26, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 2 },
});
