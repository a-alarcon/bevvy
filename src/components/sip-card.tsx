import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/pressable';
import { Avatar } from '@/components/avatar';
import { LikeButton } from '@/components/like-button';
import { ThemedText } from '@/components/themed-text';
import { photoUrl } from '@/lib/photos';
import { drinksText, postTaste, type ExtraDrink } from '@/lib/reviews';
import { useTheme, type Theme } from '@/theme';

export type FeedSip = {
  id: string;
  user_id: string;
  place_id: string;
  drink_name: string;
  drink_type: string;
  taste: number;
  notes: string | null;
  sipped_on: string;
  created_at: string;
  flavors: string[] | null;
  per_drink: boolean;
  extra_drinks: ExtraDrink[];
  tagged: string[];
  collab_ids: string[]; // friends who accepted a cross-post
  profiles: { username: string | null; display_name: string | null } | null;
  places: { name: string | null; area: string | null } | null;
  likes: { count: number }[];
  comments: { count: number }[];
  sip_photos: { path: string }[];
};

/** Columns a FeedSip needs, for .select(). */
export const FEED_SIP_COLUMNS =
  'id, user_id, place_id, drink_name, drink_type, taste, notes, sipped_on, created_at, flavors, per_drink, extra_drinks, tagged, collab_ids, profiles!sips_user_id_fkey(username, display_name), places(name, area), likes(count), comments(count), sip_photos(path, created_at)';

/** Embedded counts arrive as [{ count }]. */
export const countOf = (rows: { count: number }[] | undefined) => rows?.[0]?.count ?? 0;

export const drinkColor = (t: Theme, type: string) =>
  ({
    matcha: t.drink.matcha,
    ube: t.drink.ube,
    hojicha: t.drink.hojicha,
    coffee: t.drink.coffee,
    milk_tea: t.drink.milkTea,
    fruit_tea: t.drink.fruitTea,
    chocolate: t.drink.chocolate,
    strawberry: t.drink.strawberry,
    sea_salt: t.drink.seaSalt,
    cold_brew: t.drink.coldBrew,
    horchata: t.drink.horchata,
    frappe: t.drink.frappe,
    soda: t.drink.soda,
  })[type] ?? t.pink;

/** Mixes a #RRGGBB color toward another by amount (0–1). */
const mix = (a: string, b: string, amount: number) =>
  '#' +
  [1, 3, 5]
    .map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - amount) + parseInt(b.slice(i, i + 2), 16) * amount))
    .map((n) => n.toString(16).padStart(2, '0'))
    .join('');

/** Colored tiles in the design are soft gradients: lighter at the top left, deeper at the bottom right. Spread into a style. */
export const tileFill = (color: string) => ({
  backgroundColor: color,
  experimental_backgroundImage: `linear-gradient(135deg, ${mix(color, '#FFFFFF', 0.22)}, ${color} 55%, ${mix(color, '#000000', 0.12)})`,
});

// Sips without photos get a drink-colored card with their notes instead.
export function SipCard({ sip, liked }: { sip: FeedSip; liked: boolean }) {
  const theme = useTheme();
  const who = sip.profiles?.display_name || sip.profiles?.username || 'Someone';
  const where = sip.places?.name ?? 'a cafe';
  const photo = sip.sip_photos?.[0]?.path;

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/sip/[id]', params: { id: sip.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${drinksText(sip)}, ${who} at ${where}, rated ${Number(postTaste(sip).toFixed(1))} stars`}
      style={[styles.card, { ...tileFill(drinkColor(theme, sip.drink_type)) }]}>
      {photo && <Image source={{ uri: photoUrl(photo) }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />}
      {!photo && sip.notes && (
        <ThemedText style={[styles.notes, { color: theme.onDrink }]} numberOfLines={3}>
          “{sip.notes}”
        </ThemedText>
      )}
      <View style={[styles.label, { backgroundColor: theme.card + 'EE' }]}>
        <Pressable
          onPress={() => router.push({ pathname: '/user/[id]', params: { id: sip.user_id } })}
          accessibilityRole="link"
          accessibilityLabel={`${who}'s profile`}
          hitSlop={6}>
          <Avatar name={who} size={32} userId={sip.user_id} />
        </Pressable>
        <View style={styles.flex}>
          <ThemedText style={{ fontWeight: '600' }} numberOfLines={1}>
            {drinksText(sip)}
          </ThemedText>
          <ThemedText type="small" numberOfLines={1}>
            {who} at {where}
          </ThemedText>
        </View>
        <ThemedText type="small" style={{ color: theme.star, opacity: 1, fontWeight: '600' }}>
          ★ {Number(postTaste(sip).toFixed(1))}
        </ThemedText>
        <LikeButton key={`${liked}-${countOf(sip.likes)}`} sipId={sip.id} liked={liked} count={countOf(sip.likes)} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { height: 240, borderRadius: 24, padding: 10, justifyContent: 'flex-end', overflow: 'hidden' },
  notes: { fontSize: 18, lineHeight: 24, padding: 10, marginBottom: 'auto' },
  label: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 14 }, // card radius 24 minus its 10 padding, so the corners run parallel
});
