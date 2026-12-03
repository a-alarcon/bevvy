import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/pressable';
import { BackHeader } from '@/components/back-header';
import { ReviewCard, starsText } from '@/components/review-card';
import { Segmented } from '@/components/segmented';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useProfile } from '@/hooks/use-profile';
import { byRelevance, loadMine, loadReviews, menuFrom, summaryOf, type Review } from '@/lib/reviews';
import { fonts, useTheme } from '@/theme';

type Rating = 'any' | '5' | '4+' | '3-';
const NO_FILTERS = { rating: 'any' as Rating, drink: null as string | null, photos: false, friends: false };

// shortcut: filters are quick chips instead of the design's filter sheet (p.101); same filters, one tap each.
// Reviews can't show Iced / Oat milk / sweetness: sips don't record those yet.
export default function ReviewsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { userId } = useProfile();
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [mine, setMine] = useState({ liked: new Set<string>(), following: new Set<string>() });
  const [error, setError] = useState<string | null>(null);
  const [loads, setLoads] = useState(0);
  const [sort, setSort] = useState<'relevant' | 'recent'>('relevant');
  const [filters, setFilters] = useState(NO_FILTERS);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        const r = await loadReviews(id);
        const m = await loadMine(userId, id);
        if (cancelled) return;
        setReviews(r.reviews);
        setError(r.error);
        setMine(m);
        setLoads((n) => n + 1);
      })();
      return () => {
        cancelled = true;
      };
    }, [id, userId]),
  );

  const all = reviews ?? [];
  const summary = summaryOf(all);
  const drinks = menuFrom(all).slice(0, 6).map((m) => m.name);
  const shown = all
    .filter((r) => {
      const t = Math.round(Number(r.taste));
      if (filters.rating === '5' && t < 5) return false;
      if (filters.rating === '4+' && t < 4) return false;
      if (filters.rating === '3-' && t > 3) return false;
      if (filters.drink && r.drink_name.trim().toLowerCase() !== filters.drink.toLowerCase()) return false;
      if (filters.photos && r.sip_photos.length === 0) return false;
      if (filters.friends && !mine.following.has(r.user_id)) return false;
      return true;
    })
    .sort(sort === 'relevant' ? byRelevance : (a, b) => b.created_at.localeCompare(a.created_at));

  const chip = (key: string, label: string, on: boolean, onPress: () => void) => (
    <Pressable
      key={key}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[styles.chip, { backgroundColor: on ? theme.primary : theme.card }]}>
      <ThemedText type="small" style={{ opacity: 1, color: on ? theme.onPrimary : theme.text }}>
        {label}
      </ThemedText>
    </Pressable>
  );
  const isClear = filters.rating === 'any' && !filters.drink && !filters.photos && !filters.friends;
  const score = (label: string, value: number | null) => (
    <View key={label} style={[styles.score, { backgroundColor: theme.bg }]}>
      <ThemedText type="small">{label}</ThemedText>
      <ThemedText style={{ fontWeight: '700' }}>{value != null ? value.toFixed(1) : '–'}</ThemedText>
    </View>
  );
  const maxStars = Math.max(1, ...summary.stars);

  return (
    <ThemedView style={styles.flex}>
      <BackHeader title="Reviews" />
      <ScrollView contentContainerStyle={styles.container}>
        {error && <ThemedText style={{ color: theme.error }}>{error}</ThemedText>}

        <View style={[styles.card, { backgroundColor: theme.card }]}>
          <View style={styles.row}>
            <View style={styles.big}>
              <ThemedText style={styles.bigNumber}>{summary.taste != null ? summary.taste.toFixed(1) : '–'}</ThemedText>
              {summary.taste != null && <ThemedText style={{ color: theme.star }}>{starsText(summary.taste)}</ThemedText>}
              <ThemedText type="small">
                {all.length} {all.length === 1 ? 'review' : 'reviews'}
              </ThemedText>
            </View>
            <View style={[styles.flex, { gap: 4 }]}>
              {summary.stars.map((n, i) => (
                <View key={i} style={styles.row} accessible accessibilityLabel={`${5 - i} stars: ${n}`}>
                  <ThemedText type="small" style={{ width: 10 }}>
                    {5 - i}
                  </ThemedText>
                  <View style={[styles.track, { backgroundColor: theme.text + '14' }]}>
                    <View style={{ width: `${(n / maxStars) * 100}%`, height: '100%', borderRadius: 3, backgroundColor: theme.star }} />
                  </View>
                </View>
              ))}
            </View>
          </View>
          <View style={styles.row}>
            {score('Taste', summary.taste)}
            {score('Value', summary.value)}
            {score('Ambiance', summary.ambiance)}
          </View>
        </View>

        <Segmented
          label="Sort reviews"
          options={[
            { value: 'relevant', label: 'Relevant' },
            { value: 'recent', label: 'Recent' },
          ]}
          value={sort}
          onChange={(v) => v && setSort(v)}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.chips}>
          {chip('all', 'All', isClear, () => setFilters(NO_FILTERS))}
          {chip('photos', 'With photos', filters.photos, () => setFilters({ ...filters, photos: !filters.photos }))}
          {chip('friends', 'Friends', filters.friends, () => setFilters({ ...filters, friends: !filters.friends }))}
          {(['5', '4+', '3-'] as const).map((r) =>
            chip(r, r === '3-' ? '3★ & below' : `${r}★`, filters.rating === r, () =>
              setFilters({ ...filters, rating: filters.rating === r ? 'any' : r }),
            ),
          )}
          {drinks.map((d) =>
            chip(`drink-${d}`, d, filters.drink === d, () => setFilters({ ...filters, drink: filters.drink === d ? null : d })),
          )}
        </ScrollView>

        {reviews && shown.length === 0 && (
          <View style={[styles.card, styles.empty, { backgroundColor: theme.card }]}>
            <View style={[styles.emptyIcon, { backgroundColor: theme.star + '22' }]}>
              <ThemedText style={{ fontSize: 26, lineHeight: 32 }}>☕</ThemedText>
            </View>
            <ThemedText style={styles.emptyTitle}>{all.length ? 'No reviews match' : 'No reviews yet'}</ThemedText>
            <ThemedText type="small" style={{ textAlign: 'center' }}>
              {all.length ? 'Try fewer filters to see more sips.' : 'Log a sip here to write the first one.'}
            </ThemedText>
            {!isClear && (
              <Pressable
                onPress={() => setFilters(NO_FILTERS)}
                accessibilityRole="button"
                style={[styles.chip, { backgroundColor: theme.primary, marginTop: 4 }]}>
                <ThemedText type="small" style={{ color: theme.onPrimary, opacity: 1, fontWeight: '600' }}>
                  Clear filters
                </ThemedText>
              </Pressable>
            )}
          </View>
        )}
        {shown.map((r) => (
          <ReviewCard key={`${r.id}-${loads}`} review={r} liked={mine.liked.has(r.id)} />
        ))}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 12, padding: 20, paddingTop: 4, paddingBottom: 60 },
  card: { borderRadius: 20, padding: 16, gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  big: { alignItems: 'center', width: 110 },
  bigNumber: { fontFamily: fonts.serif, fontSize: 48, lineHeight: 56, fontWeight: '700' },
  track: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  score: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 12 },
  bleed: { marginHorizontal: -20 },
  chips: { gap: 8, paddingHorizontal: 20 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18 },
  empty: { alignItems: 'center', paddingVertical: 28, gap: 8 },
  emptyIcon: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontFamily: fonts.serif, fontSize: 20, lineHeight: 26, fontWeight: '700' },
});
