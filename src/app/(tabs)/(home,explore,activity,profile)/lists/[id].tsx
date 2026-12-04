import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable } from '@/components/pressable';
import { BackHeader } from '@/components/back-header';
import { ListMosaic } from '@/components/list-mosaic';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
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
  const mine = id === userId;

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      Promise.all([
        loadLists(id),
        id === userId
          ? supabase.from('list_follows').select(`list:lists(${LIST_COLUMNS})`).eq('user_id', id).order('created_at', { ascending: false })
          : null,
      ]).then(([r, f]) => {
        if (cancelled) return;
        setLists(r.lists);
        setError(r.error);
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
        {lists?.length === 0 && !mine && <ThemedText type="small">No lists to show yet.</ThemedText>}
        <View style={styles.grid}>
          {mine && (
            <Pressable onPress={newList} accessibilityRole="button" style={styles.tile}>
              <View style={[styles.newTile, { borderColor: theme.text + '44' }]}>
                <ThemedText style={styles.plusText}>+</ThemedText>
                <ThemedText>New list</ThemedText>
              </View>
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
  plus: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  plusText: { fontSize: 28, lineHeight: 32 },
});
