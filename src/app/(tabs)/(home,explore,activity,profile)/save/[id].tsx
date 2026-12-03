import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/pressable';
import { ListMosaic } from '@/components/list-mosaic';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useProfile } from '@/hooks/use-profile';
import { loadLists, spotsOf, spotsText, VISIBILITY_LABEL, type List } from '@/lib/lists';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

/** "Save to" sheet for a cafe (design p.104): Favorites, Want to try, and your lists. id = the place. */
export default function SaveScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { userId } = useProfile();
  const [place, setPlace] = useState<{ name: string | null; area: string | null } | null>(null);
  const [favorite, setFavorite] = useState(false);
  const [bookmark, setBookmark] = useState(false);
  const [lists, setLists] = useState<List[]>([]);
  const [onLists, setOnLists] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    Promise.all([
      supabase.from('places').select('name, area').eq('id', id).single(),
      supabase.from('favorites').select('place_id').eq('user_id', userId).eq('place_id', id).maybeSingle(),
      supabase.from('bookmarks').select('place_id').eq('user_id', userId).eq('place_id', id).maybeSingle(),
      loadLists(userId),
    ]).then(([p, f, b, l]) => {
      if (cancelled) return;
      setPlace(p.data);
      setFavorite(!!f.data);
      setBookmark(!!b.data);
      setLists(l.lists);
      setOnLists(new Set(l.lists.filter((x) => x.list_spots.some((s) => s.place_id === id)).map((x) => x.id)));
    });
    return () => {
      cancelled = true;
    };
  }, [id, userId]);

  /** Flip at once; flip back and say so if the database says no (23505 = already there, which is fine). */
  async function flip(
    on: boolean,
    set: (v: boolean) => void,
    write: () => PromiseLike<{ error: { code: string; message: string } | null }>,
  ) {
    set(on);
    setError(null);
    const { error } = await write();
    if (error && error.code !== '23505') {
      set(!on);
      setError(error.message);
    }
  }

  const toggleList = (l: List) => {
    const on = !onLists.has(l.id);
    const set = (v: boolean) =>
      setOnLists((prev) => {
        const next = new Set(prev);
        if (v) next.add(l.id);
        else next.delete(l.id);
        return next;
      });
    // New spots go to the end of the list.
    const position = Math.max(-1, ...l.list_spots.map((s) => s.position)) + 1;
    flip(on, set, () =>
      on
        ? supabase.from('list_spots').insert({ list_id: l.id, place_id: id, position })
        : supabase.from('list_spots').delete().eq('list_id', l.id).eq('place_id', id),
    );
  };

  const row = (key: string, icon: ReactNode, title: string, sub: string, checked: boolean, onPress: () => void) => (
    <Pressable
      key={key}
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={title}
      style={styles.row}>
      {icon}
      <View style={styles.flex}>
        <ThemedText style={{ fontWeight: '600' }} numberOfLines={1}>
          {title}
        </ThemedText>
        <ThemedText type="small">{sub}</ThemedText>
      </View>
      <View
        style={[styles.check, checked ? { backgroundColor: theme.drink.matcha } : { borderWidth: 1.5, borderColor: theme.text + '44' }]}>
        {checked && <ThemedText style={{ color: theme.paper, fontWeight: '700' }}>✓</ThemedText>}
      </View>
    </Pressable>
  );
  const iconBox = (glyph: string, bg: string, color: string) => (
    <View style={[styles.icon, { backgroundColor: bg }]}>
      <ThemedText style={{ color, fontSize: 18 }}>{glyph}</ThemedText>
    </View>
  );

  return (
    <ThemedView style={styles.flex}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <View style={styles.flex}>
            <ThemedText style={styles.title}>Save to</ThemedText>
            <ThemedText type="small">{[place?.name, place?.area?.split(',')[0]].filter(Boolean).join(' · ')}</ThemedText>
          </View>
          <Pressable onPress={() => router.back()} accessibilityRole="button" hitSlop={10}>
            <ThemedText style={{ color: theme.star, fontWeight: '600' }}>Done</ThemedText>
          </Pressable>
        </View>
        {error && (
          <ThemedText type="small" style={{ color: theme.error, opacity: 1 }} accessibilityRole="alert">
            {error}
          </ThemedText>
        )}

        <View style={[styles.card, { backgroundColor: theme.card }]}>
          {row('fav', iconBox('♥', theme.pink + '33', theme.pink), 'Favorites', 'Shown on your profile', favorite, () =>
            flip(!favorite, setFavorite, () =>
              !favorite
                ? supabase.from('favorites').insert({ user_id: userId, place_id: id })
                : supabase
                    .from('favorites')
                    .delete()
                    .eq('user_id', userId ?? '')
                    .eq('place_id', id),
            ),
          )}
          {row('want', iconBox('★', theme.star + '22', theme.star), 'Want to try', 'Your bookmarks', bookmark, () =>
            flip(!bookmark, setBookmark, () =>
              !bookmark
                ? supabase.from('bookmarks').insert({ place_id: id })
                : supabase
                    .from('bookmarks')
                    .delete()
                    .eq('user_id', userId ?? '')
                    .eq('place_id', id),
            ),
          )}
        </View>

        <ThemedText style={styles.heading}>Your lists</ThemedText>
        <View style={[styles.card, { backgroundColor: theme.card }]}>
          {lists.length === 0 && (
            <ThemedText type="small" style={styles.emptyText}>
              No lists yet. Lists group spots, like &quot;Ube crawl&quot; or &quot;To try in BGC&quot;.
            </ThemedText>
          )}
          {lists.map((l) =>
            row(
              l.id,
              <ListMosaic placeIds={spotsOf(l).map((p) => p.id)} style={styles.mosaic} radius={10} />,
              l.name,
              `${spotsText(l.list_spots.length)} · ${VISIBILITY_LABEL[l.visibility]}`,
              onLists.has(l.id),
              () => toggleList(l),
            ),
          )}
          <Pressable
            onPress={() => router.replace({ pathname: '/list/edit', params: { placeId: id } })}
            accessibilityRole="button"
            style={styles.row}>
            <View style={[styles.icon, styles.dashed, { borderColor: theme.text + '44' }]}>
              <ThemedText style={{ fontSize: 20 }}>+</ThemedText>
            </View>
            <ThemedText style={{ color: theme.star, fontWeight: '600' }}>
              {lists.length ? 'New list' : 'Create a list with this spot'}
            </ThemedText>
          </Pressable>
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 12, padding: 20, paddingTop: 24 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  title: { fontFamily: fonts.serif, fontSize: 24, lineHeight: 30, fontWeight: '700' },
  heading: { fontFamily: fonts.serif, fontSize: 18, fontWeight: '600', marginTop: 6 },
  emptyText: { paddingTop: 12 },
  card: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  icon: { width: 44, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  dashed: { borderWidth: 1.5, borderStyle: 'dashed' },
  mosaic: { width: 44, height: 44 },
  check: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});
