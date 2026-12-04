import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/back-header';
import { SpotTile, type Spot } from '@/components/spot-tile';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useProfile } from '@/hooks/use-profile';
import { supabase } from '@/lib/supabase';

// shortcut: no reordering (the first 4 hearted are the top 4) and no ratings on tiles; unheart from the cafe page.
export default function FavoritesScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useProfile();
  const [spots, setSpots] = useState<Spot[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      supabase
        .from('favorites')
        .select('place:places(id, name, area)')
        .eq('user_id', id)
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

  return (
    <ThemedView style={styles.flex}>
      <BackHeader title="Favorites" />
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 40 }]}>
        {spots && (
          <ThemedText type="small">
            {spots.length} {spots.length === 1 ? 'spot' : 'spots'}
            {mine ? " you've hearted. Your top 4 show on your profile." : ' hearted.'}
          </ThemedText>
        )}
        <View style={styles.grid}>
          {spots?.map((s, i) => (
            <SpotTile key={s.id} spot={s} index={i} style={styles.tile} badge={i < 4 ? 'TOP 4' : undefined} />
          ))}
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 14, padding: 20, paddingTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  tile: { width: '47.5%' },
});
