import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import Animated, { Easing, LinearTransition } from 'react-native-reanimated';
import { SymbolView } from 'expo-symbols';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/back-header';
import { Pressable } from '@/components/pressable';
import { SpotTile, type Spot } from '@/components/spot-tile';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { SkeletonRows } from '@/components/skeleton';
import { useProfile } from '@/hooks/use-profile';
import { haptic } from '@/lib/preferences';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

// shortcut: rearrange with up/down buttons instead of drag (no gesture library), like the list editor; no ratings on tiles.
export default function FavoritesScreen() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useProfile();
  const [spots, setSpots] = useState<Spot[] | null>(null);
  const [arranging, setArranging] = useState(false);
  const [saving, setSaving] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      supabase
        .from('favorites')
        .select('place:places(id, name, area)')
        .eq('user_id', id)
        .order('position', { nullsFirst: false }) // your order first, then new ones oldest first
        .order('created_at')
        .limit(200)
        .then(({ data }) => {
          if (!cancelled) setSpots(((data ?? []) as unknown as { place: Spot | null }[]).flatMap((f) => (f.place ? [f.place] : [])));
        });
      return () => {
        cancelled = true;
      };
    }, [id]),
  );

  const mine = id === userId;

  // Unheart right from the grid; the tile goes at once and comes back if the save fails.
  async function unheart(s: Spot) {
    const before = spots;
    haptic();
    setSpots((list) => list?.filter((x) => x.id !== s.id) ?? null);
    const { error } = await supabase.from('favorites').delete().eq('user_id', id).eq('place_id', s.id);
    if (error) {
      setSpots(before);
      Alert.alert('Could not remove', error.message);
    }
  }

  const move = (i: number, by: number) =>
    setSpots((prev) => {
      if (!prev) return prev;
      const next = [...prev];
      const [s] = next.splice(i, 1);
      next.splice(i + by, 0, s);
      return next;
    });

  // Saves every spot's place in the order; if any write fails, says so and keeps you in Rearrange to try again.
  async function saveOrder() {
    if (!spots) return;
    setSaving(true);
    const results = await Promise.all(
      spots.map((s, i) => supabase.from('favorites').update({ position: i }).eq('user_id', id).eq('place_id', s.id)),
    );
    setSaving(false);
    const failed = results.find((r) => r.error);
    if (failed?.error) Alert.alert('Could not save the order', failed.error.message);
    else setArranging(false);
  }

  const headerButton =
    mine && spots && spots.length > 1 ? (
      <Pressable
        onPress={arranging ? saveOrder : () => setArranging(true)}
        disabled={saving}
        accessibilityRole="button"
        hitSlop={8}
        style={[styles.pill, { backgroundColor: arranging ? theme.primary : theme.card }]}>
        <ThemedText type="small" style={{ opacity: 1, fontWeight: '600', color: arranging ? theme.onPrimary : theme.text }}>
          {saving ? 'Saving…' : arranging ? 'Done' : 'Rearrange'}
        </ThemedText>
      </Pressable>
    ) : undefined;

  const arrow = (s: Spot, i: number, by: -1 | 1) => {
    const off = !spots || i + by < 0 || i + by >= spots.length;
    return (
      <Pressable
        onPress={() => move(i, by)}
        disabled={off}
        accessibilityRole="button"
        accessibilityLabel={`Move ${s.name ?? 'spot'} ${by < 0 ? 'up' : 'down'}`}
        hitSlop={6}
        style={[styles.arrow, { backgroundColor: theme.bg, opacity: off ? 0.3 : 1 }]}>
        <SymbolView
          name={by < 0 ? { ios: 'chevron.up', android: 'keyboard_arrow_up' } : { ios: 'chevron.down', android: 'keyboard_arrow_down' }}
          size={16}
          weight="semibold"
          tintColor={theme.text}
        />
      </Pressable>
    );
  };

  return (
    <ThemedView style={styles.flex}>
      <BackHeader title="Favorites" right={headerButton} />
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 40 }]}>
        {spots === null && <SkeletonRows />}
        {spots && (
          <ThemedText type="small">
            {arranging
              ? 'Move your favorites up or down. The top 4 show on your profile.'
              : `${spots.length} ${spots.length === 1 ? 'spot' : 'spots'}${mine ? " you've hearted. Your top 4 show on your profile." : ' hearted.'}`}
          </ThemedText>
        )}
        {arranging && spots ? (
          <Animated.View
            layout={LinearTransition.duration(200).easing(Easing.out(Easing.cubic))}
            style={[styles.card, { backgroundColor: theme.card }]}>
            {spots.map((s, i) => (
              <Animated.View
                key={s.id}
                layout={LinearTransition.duration(200).easing(Easing.out(Easing.cubic))}
                style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.text + '22' }]}>
                <ThemedText style={[styles.rank, { color: i < 4 ? theme.pink : theme.text + '66' }]}>{i + 1}</ThemedText>
                <View style={styles.flex}>
                  <ThemedText style={{ fontWeight: '600' }} numberOfLines={1}>
                    {s.name}
                  </ThemedText>
                  <ThemedText type="small" numberOfLines={1}>
                    {i < 4 ? 'Top 4' : (s.area ?? '')}
                  </ThemedText>
                </View>
                {arrow(s, i, -1)}
                {arrow(s, i, 1)}
              </Animated.View>
            ))}
          </Animated.View>
        ) : (
          <View style={styles.grid}>
            {spots?.map((s, i) => (
              <SpotTile
                key={s.id}
                spot={s}
                index={i}
                style={styles.tile}
                badge={i < 4 ? 'TOP 4' : undefined}
                corner={
                  mine && (
                    <Pressable
                      onPress={() => unheart(s)}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${s.name ?? 'spot'} from favorites`}
                      hitSlop={8}
                      style={[styles.heart, { backgroundColor: theme.card + 'EE' }]}>
                      <SymbolView name={{ ios: 'heart.fill', android: 'favorite' }} size={16} tintColor={theme.pink} />
                    </Pressable>
                  )
                }
              />
            ))}
          </View>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 14, padding: 20, paddingTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  tile: { width: '47.5%' },
  pill: { minHeight: 36, paddingHorizontal: 14, borderRadius: 18, justifyContent: 'center' },
  card: { borderRadius: 20, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  rank: { fontFamily: fonts.serif, fontSize: 22, lineHeight: 28, fontWeight: '700', width: 28, textAlign: 'center' },
  arrow: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  heart: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
