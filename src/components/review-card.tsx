import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/pressable';
import { Avatar } from '@/components/avatar';
import { LikeButton } from '@/components/like-button';
import { countOf, drinkColor, tileFill } from '@/components/sip-card';
import { ThemedText } from '@/components/themed-text';
import { photoUrl } from '@/lib/photos';
import { authorOf, likesOf, type Review } from '@/lib/reviews';
import { timeAgo } from '@/lib/time';
import { useTheme } from '@/theme';

export const starsText = (n: number) => {
  const full = Math.round(Number(n));
  return '★'.repeat(full) + '☆'.repeat(5 - full);
};

/**
 * A sip shown as a review. compact = the cafe page carousel card (with a label like TOP REVIEW);
 * otherwise the full card on the Reviews page. Give it a key that changes on reload (for LikeButton).
 */
export function ReviewCard({ review: r, liked, label, compact }: { review: Review; liked: boolean; label?: string; compact?: boolean }) {
  const theme = useTheme();
  const name = authorOf(r);
  const photo = r.sip_photos[0];

  const image = (style: object) => (
    <View style={[style, { ...tileFill(drinkColor(theme, r.drink_type)) }]}>
      {photo && <Image source={{ uri: photoUrl(photo.path) }} style={StyleSheet.absoluteFill} contentFit="cover" />}
    </View>
  );

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/sip/[id]', params: { id: r.id } })}
      accessibilityRole="button"
      style={[styles.card, compact && styles.compact, { backgroundColor: theme.card }]}>
      {label && (
        <ThemedText type="small" style={[styles.label, { color: label === 'Top review' ? theme.pink : theme.drink.matcha }]}>
          {label}
        </ThemedText>
      )}
      <View style={styles.row}>
        <Pressable
          onPress={() => router.push({ pathname: '/user/[id]', params: { id: r.user_id } })}
          accessibilityRole="link"
          accessibilityLabel={name}
          style={[styles.row, styles.flex]}>
          <Avatar name={name} size={36} userId={r.user_id} />
          <View style={styles.flex}>
            <ThemedText style={{ fontWeight: '600' }} numberOfLines={1}>
              {name}
            </ThemedText>
            <ThemedText type="small" numberOfLines={1}>
              {compact
                ? `${r.drink_name} · ${timeAgo(r.created_at)}`
                : timeAgo(r.created_at) + (r.visibility === 'mutuals' ? ' · Mutuals' : '')}
            </ThemedText>
          </View>
        </Pressable>
        {!compact && <ThemedText style={{ color: theme.star }}>{starsText(r.taste)}</ThemedText>}
      </View>

      {compact ? (
        <>
          <ThemedText style={{ color: theme.star }} accessibilityLabel={`${r.taste} stars`}>
            {starsText(r.taste)}
          </ThemedText>
          <View style={[styles.row, styles.flex, { alignItems: 'flex-start' }]}>
            <ThemedText style={styles.flex} numberOfLines={4}>
              {r.notes || r.drink_name}
            </ThemedText>
            {photo && image(styles.thumb)}
          </View>
        </>
      ) : (
        <>
          <ThemedText style={{ fontWeight: '700' }}>{r.drink_name}</ThemedText>
          {r.notes && <ThemedText>{r.notes}</ThemedText>}
          {photo && image(styles.photo)}
        </>
      )}

      <View style={styles.row}>
        <LikeButton sipId={r.id} liked={liked} count={likesOf(r)} />
        <Pressable
          onPress={() => router.push({ pathname: '/sip/comments/[id]', params: { id: r.id } })}
          accessibilityRole="button"
          accessibilityLabel={`${countOf(r.comments)} comments`}
          hitSlop={8}>
          <ThemedText type="small">💬 {countOf(r.comments)}</ThemedText>
        </Pressable>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: 8, padding: 16, borderRadius: 20 },
  compact: { width: 280 },
  label: { letterSpacing: 1.5, textTransform: 'uppercase', fontWeight: '700', fontSize: 11, opacity: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  thumb: { width: 64, height: 64, borderRadius: 12, overflow: 'hidden' },
  photo: { height: 180, borderRadius: 16, overflow: 'hidden' },
});
