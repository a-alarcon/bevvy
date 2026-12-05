import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { SymbolView } from 'expo-symbols';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable } from '@/components/pressable';
import { BackHeader } from '@/components/back-header';
import { ListMosaic } from '@/components/list-mosaic';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { SkeletonCards } from '@/components/skeleton';
import { useProfile } from '@/hooks/use-profile';
import { LIST_COLUMNS, loadLists, spotsOf, spotsText, VISIBILITY_LABEL, type List } from '@/lib/lists';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

/** Someone's lists as a grid of mosaics (design p.74). id = the user. */
export default function ListsScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { userId } = useProfile();
  const [lists, setLists] = useState<List[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [followed, setFollowed] = useState<List[]>([]); // other people's lists you follow (your own page only)
  const [favorites, setFavorites] = useState<string[] | null>(null); // place ids in Favorites order; null = hidden
  const mine = id === userId;

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      Promise.all([
        loadLists(id),
        id === userId
          ? supabase.from('list_follows').select(`list:lists(${LIST_COLUMNS})`).eq('user_id', id).order('created_at', { ascending: false })
          : null,
        // Favorites shows as a built-in list, in your Rearrange order, unless they hide it on their profile.
        supabase
          .from('favorites')
          .select('place_id')
          .eq('user_id', id)
          .order('position', { nullsFirst: false })
          .order('created_at')
          .limit(200),
        id === userId ? null : supabase.from('profiles').select('hidden_sections').eq('id', id).maybeSingle(),
      ]).then(([r, f, fav, prof]) => {
        if (cancelled) return;
        setLists(r.lists);
        setError(r.error);
        const hidden = ((prof?.data?.hidden_sections as string[] | undefined) ?? []).includes('favorites');
        setFavorites(hidden ? null : (fav.data ?? []).map((x) => x.place_id as string));
        // A list that went private or was deleted comes back empty here.
        setFollowed(((f?.data ?? []) as unknown as { list: List | null }[]).flatMap((x) => (x.list ? [x.list] : [])));
      });
      return () => {
        cancelled = true;
      };
    }, [id, userId]),
  );

  const newList = () => router.push('/list/edit');
  const tile = (l: List, byline?: string) => (
    <Pressable
      key={l.id}
      onPress={() => router.push({ pathname: '/list/[id]', params: { id: l.id } })}
      accessibilityRole="button"
      style={styles.tile}>
      <ListMosaic placeIds={spotsOf(l).map((p) => p.id)} />
      <ThemedText style={{ fontWeight: '600' }} numberOfLines={1}>
        {l.name}
      </ThemedText>
      <ThemedText type="small">
        {spotsText(l.list_spots.length)}
        {byline ? ` · ${byline}` : l.visibility !== 'public' ? ` · ${VISIBILITY_LABEL[l.visibility]}` : ''}
      </ThemedText>
    </Pressable>
  );

  return (
    <ThemedView style={styles.flex}>
      <BackHeader
        title="Lists"
        right={
          mine ? (
            <Pressable
              onPress={newList}
              accessibilityRole="button"
              accessibilityLabel="New list"
              hitSlop={8}
              style={[styles.plus, { backgroundColor: theme.card }]}>
              <ThemedText style={styles.plusText}>+</ThemedText>
            </Pressable>
          ) : undefined
        }
      />
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 40 }]}>
        {error && <ThemedText style={{ color: theme.error }}>{error}</ThemedText>}
        {lists === null && !error && <SkeletonCards count={2} height={160} />}
        {lists?.length === 0 && !mine && !favorites?.length && <ThemedText type="small">No lists to show yet.</ThemedText>}
        <View style={styles.grid}>
          {mine && (
            <Pressable onPress={newList} accessibilityRole="button" style={styles.tile}>
              <View style={[styles.newTile, { borderColor: theme.text + '44' }]}>
                <ThemedText style={styles.plusText}>+</ThemedText>
                <ThemedText>New list</ThemedText>
              </View>
            </Pressable>
          )}
          {favorites && (mine || favorites.length > 0) && (
            <Pressable
              onPress={() => router.push({ pathname: '/favorites/[id]', params: { id } })}
              accessibilityRole="button"
              accessibilityLabel={`Favorites, ${spotsText(favorites.length)}`}
              style={styles.tile}>
              <View>
                <ListMosaic placeIds={favorites} />
                <View style={[styles.heart, { backgroundColor: theme.card + 'EE' }]}>
                  <SymbolView name={{ ios: 'heart.fill', android: 'favorite' }} size={14} tintColor={theme.pink} />
                </View>
              </View>
              <ThemedText style={{ fontWeight: '600' }}>Favorites</ThemedText>
              <ThemedText type="small">{spotsText(favorites.length)}</ThemedText>
            </Pressable>
          )}
          {lists?.map((l) => tile(l))}
        </View>

        {followed.length > 0 && (
          <>
            <ThemedText style={styles.heading}>Following</ThemedText>
            <View style={styles.grid}>{followed.map((l) => tile(l, l.profiles?.display_name || l.profiles?.username || undefined))}</View>
          </>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { padding: 20, paddingTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 18 },
  tile: { width: '48%', gap: 4 },
  newTile: {
    aspectRatio: 1,
    borderRadius: 18,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  heading: { fontFamily: fonts.serif, fontSize: 20, fontWeight: '600', marginTop: 24, marginBottom: 12 },
  heart: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plus: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  plusText: { fontSize: 28, lineHeight: 32 },
});
