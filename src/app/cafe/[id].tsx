import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { photoUrl } from '@/lib/photos';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

type Cafe = { id: string; name: string | null; area: string | null; lat: number | null; lng: number | null; osm_id: string | null };
type Review = {
  id: string;
  user_id: string;
  drink_name: string;
  taste: number;
  notes: string | null;
  sipped_on: string;
  profiles: { username: string | null; display_name: string | null } | null;
};

// shortcut: no hours, phone, menu, review tags, events or branches yet: the schema has none of them.
export default function CafeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [cafe, setCafe] = useState<Cafe | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [count, setCount] = useState(0);
  const [photos, setPhotos] = useState<{ path: string; sip_id: string }[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [c, r, p] = await Promise.all([
        supabase.from('places').select('id, name, area, lat, lng, osm_id').eq('id', id).single(),
        // RLS already hides other people's private and non-mutual sips.
        supabase
          .from('sips')
          .select('id, user_id, drink_name, taste, notes, sipped_on, profiles!sips_user_id_fkey(username, display_name)', { count: 'exact' })
          .eq('place_id', id)
          .order('created_at', { ascending: false })
          .limit(50),
        // Latest photos from sips here that you're allowed to see.
        supabase
          .from('sip_photos')
          .select('path, sip_id, sip:sips!inner(place_id)')
          .eq('sip.place_id', id)
          .order('created_at', { ascending: false })
          .limit(12),
      ]);
      if (cancelled) return;
      setError(c.error?.message ?? r.error?.message ?? null);
      setCafe(c.data);
      setReviews((r.data as Review[] | null) ?? []);
      setCount(r.count ?? 0);
      setPhotos(p.data ?? []);
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  // shortcut: average taste of the latest 50 sips, computed here; move to a database view when cafes get busy.
  const rating = reviews.length ? reviews.reduce((sum, s) => sum + Number(s.taste), 0) / reviews.length : null;

  function directions() {
    if (!cafe) return;
    const label = encodeURIComponent([cafe.name, cafe.area].filter(Boolean).join(', '));
    const at = cafe.lat !== null && cafe.lng !== null ? `${cafe.lat},${cafe.lng}` : null;
    const url = Platform.select({
      ios: `https://maps.apple.com/?q=${label}${at ? `&ll=${at}` : ''}`,
      default: `https://www.google.com/maps/search/?api=1&query=${at ?? label}`,
    });
    Linking.openURL(url);
  }

  return (
    <ThemedView style={styles.flex}>
      <ScrollView contentContainerStyle={[styles.container, { paddingTop: insets.top + 8 }]}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={8}
          style={[styles.circle, { backgroundColor: theme.card }]}>
          <ThemedText style={styles.chevron}>‹</ThemedText>
        </Pressable>

        {error && (
          <ThemedText type="small" style={{ color: theme.error, opacity: 1 }} accessibilityRole="alert">
            {error}
          </ThemedText>
        )}

        {cafe && (
          <>
            {cafe.area && (
              <View style={[styles.pill, { backgroundColor: theme.card }]}>
                <ThemedText type="small" style={styles.caps}>
                  {cafe.area}
                </ThemedText>
              </View>
            )}
            <ThemedText type="title">{cafe.name}</ThemedText>
            <ThemedText type="small">
              {rating !== null && (
                <ThemedText type="small" style={{ color: theme.star, opacity: 1 }}>
                  ★ {rating.toFixed(1)} ·{' '}
                </ThemedText>
              )}
              {count} {count === 1 ? 'sip' : 'sips'}
            </ThemedText>

            <Pressable
              onPress={directions}
              accessibilityRole="button"
              style={[styles.chip, { backgroundColor: theme.card }]}>
              <ThemedText type="small" style={{ opacity: 1 }}>
                Directions
              </ThemedText>
            </Pressable>

            {photos.length > 0 && (
              <>
                <ThemedText style={styles.heading}>Photos</ThemedText>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photos}>
                  {photos.map((ph) => (
                    <Pressable
                      key={ph.path}
                      onPress={() => router.push({ pathname: '/sip/[id]', params: { id: ph.sip_id } })}
                      accessibilityRole="button"
                      accessibilityLabel="Open this photo's sip">
                      <Image source={{ uri: photoUrl(ph.path) }} style={styles.photo} contentFit="cover" transition={150} />
                    </Pressable>
                  ))}
                </ScrollView>
              </>
            )}

            <ThemedText style={styles.heading}>Reviews</ThemedText>
            {reviews.length === 0 && <ThemedText type="small">No sips here yet. Be the first.</ThemedText>}
            {reviews.map((s) => (
              <Pressable
                key={s.id}
                onPress={() => router.push({ pathname: '/sip/[id]', params: { id: s.id } })}
                accessibilityRole="button"
                style={[styles.card, { backgroundColor: theme.card }]}>
                <Pressable
                  onPress={() => router.push({ pathname: '/user/[id]', params: { id: s.user_id } })}
                  accessibilityRole="link"
                  hitSlop={6}>
                  <ThemedText style={{ fontWeight: '600' }}>
                    {s.profiles?.display_name || (s.profiles?.username ? `@${s.profiles.username}` : 'Someone')}
                  </ThemedText>
                </Pressable>
                <ThemedText type="small">
                  {s.drink_name} · {s.sipped_on}
                </ThemedText>
                <ThemedText type="small" style={{ color: theme.star, opacity: 1 }}>
                  ★ {s.taste}
                </ThemedText>
                {s.notes && <ThemedText>{s.notes}</ThemedText>}
              </Pressable>
            ))}

            {/* Required by OpenStreetMap's license (ODbL) for spots that came from it. */}
            {cafe.osm_id && (
              <ThemedText type="small" style={styles.attribution}>
                © OpenStreetMap contributors
              </ThemedText>
            )}
          </>
        )}
      </ScrollView>

      {cafe && (
        <Pressable
          onPress={() => router.navigate({ pathname: '/log', params: { placeId: cafe.id } })}
          accessibilityRole="button"
          style={[styles.fab, { backgroundColor: theme.primary, bottom: insets.bottom + 20 }]}>
          <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>+ Log a sip</ThemedText>
        </Pressable>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 12, padding: 20, paddingBottom: 140 },
  circle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  chevron: { fontSize: 28, lineHeight: 30 },
  pill: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 14 },
  caps: { textTransform: 'uppercase', letterSpacing: 1, fontSize: 12 },
  chip: { alignSelf: 'flex-start', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20 },
  heading: { fontFamily: fonts.serif, fontSize: 22, fontWeight: '600', marginTop: 12 },
  card: { gap: 4, padding: 14, borderRadius: 16 },
  photos: { gap: 10 },
  photo: { width: 140, height: 180, borderRadius: 18 },
  attribution: { textAlign: 'right', fontSize: 12 },
  fab: { position: 'absolute', right: 20, paddingHorizontal: 22, minHeight: 50, borderRadius: 25, justifyContent: 'center' },
});
