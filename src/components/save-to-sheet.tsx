import { router } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useEffect, useState, type ReactNode } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';

import { BottomSheet } from '@/components/bottom-sheet';
import { ListMosaic } from '@/components/list-mosaic';
import { Pressable } from '@/components/pressable';
import { ThemedText } from '@/components/themed-text';
import { useProfile } from '@/hooks/use-profile';
import { loadLists, spotsText, VISIBILITY_LABEL, type List } from '@/lib/lists';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

/**
 * "Save to" (design p.104): Favorites, Want to try and each of your lists, with a checkbox each.
 * Favorites and Want to try use the cafe page's own toggles, so its chips stay in step.
 */
export function SaveToSheet({
  placeId,
  name,
  area,
  visible,
  onClose,
  favorite,
  bookmark,
  onFavorite,
  onBookmark,
}: {
  placeId: string;
  name: string;
  area: string | null;
  visible: boolean;
  onClose: () => void;
  favorite: boolean;
  bookmark: boolean;
  onFavorite: () => void;
  onBookmark: () => void;
}) {
  const theme = useTheme();
  const { userId } = useProfile();
  const [lists, setLists] = useState<List[] | null>(null);

  // Fresh each time it opens, so a list made since shows up.
  useEffect(() => {
    if (!visible || !userId) return;
    let cancelled = false;
    loadLists(userId).then(({ lists, error }) => {
      if (cancelled) return;
      if (error) Alert.alert('Could not load your lists', error);
      setLists(lists);
    });
    return () => {
      cancelled = true;
    };
  }, [visible, userId]);

  const has = (l: List) => l.list_spots.some((s) => s.place_id === placeId);

  // Flips at once, flips back if the database says no.
  async function toggleList(l: List) {
    const on = has(l);
    const position = Math.max(-1, ...l.list_spots.map((s) => s.position)) + 1; // new spots go last
    const flip = (add: boolean) =>
      setLists(
        (all) =>
          all?.map((x) =>
            x.id !== l.id
              ? x
              : {
                  ...x,
                  list_spots: add
                    ? [...x.list_spots, { place_id: placeId, position, places: null }]
                    : x.list_spots.filter((s) => s.place_id !== placeId),
                },
          ) ?? null,
      );
    flip(!on);
    const { error } = on
      ? await supabase.from('list_spots').delete().eq('list_id', l.id).eq('place_id', placeId)
      : await supabase.from('list_spots').insert({ list_id: l.id, place_id: placeId, position });
    if (error && error.code !== '23505') {
      flip(on);
      Alert.alert('Could not save', error.message);
    }
  }

  const row = (key: string, thumb: ReactNode, title: string, subtitle: string, checked: boolean, onPress: () => void, first = false) => (
    <Pressable
      key={key}
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={`${title}, ${subtitle}`}
      style={[styles.row, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.text + '22' }]}>
      {thumb}
      <View style={styles.flex}>
        <ThemedText style={{ fontWeight: '600' }} numberOfLines={1}>
          {title}
        </ThemedText>
        <ThemedText type="small" numberOfLines={1}>
          {subtitle}
        </ThemedText>
      </View>
      <View
        style={[
          styles.box,
          checked ? { backgroundColor: theme.drink.matcha, borderColor: theme.drink.matcha } : { borderColor: theme.text + '40' },
        ]}>
        {checked && <SymbolView name={{ ios: 'checkmark', android: 'check' }} size={14} weight="bold" tintColor="#fff" />}
      </View>
    </Pressable>
  );
  const icon = (name: SymbolViewProps['name'], color: string) => (
    <View style={[styles.thumb, { backgroundColor: color + '26' }]}>
      <SymbolView name={name} size={22} tintColor={color} />
    </View>
  );

  return (
    <BottomSheet visible={visible} onClose={onClose} label="Save to">
      <View style={styles.head}>
        <View style={styles.flex}>
          <ThemedText style={styles.title}>Save to</ThemedText>
          <ThemedText type="small" numberOfLines={1}>
            {[name, area?.split(',')[0]].filter(Boolean).join(' · ')}
          </ThemedText>
        </View>
        <Pressable onPress={onClose} accessibilityRole="button" hitSlop={10}>
          <ThemedText style={{ color: theme.star, fontWeight: '600' }}>Done</ThemedText>
        </Pressable>
      </View>
      <ScrollView style={[styles.card, { backgroundColor: theme.card }]} contentContainerStyle={{ paddingHorizontal: 14 }}>
        {row(
          'fav',
          icon({ ios: 'heart.fill', android: 'favorite' }, theme.pink),
          'Favorites',
          'Shown on your profile',
          favorite,
          onFavorite,
          true,
        )}
        {row('try', icon({ ios: 'bookmark.fill', android: 'bookmark' }, theme.star), 'Want to try', 'Your bookmarks', bookmark, onBookmark)}
        {lists?.map((l) =>
          row(
            l.id,
            <ListMosaic placeIds={l.list_spots.map((s) => s.place_id)} style={styles.thumb} radius={12} />,
            l.name,
            `${spotsText(l.list_spots.length)} · ${VISIBILITY_LABEL[l.visibility]}`,
            has(l),
            () => toggleList(l),
          ),
        )}
        <Pressable
          onPress={() => {
            onClose();
            router.push({ pathname: '/list/edit', params: { placeId } });
          }}
          accessibilityRole="button"
          accessibilityLabel="New list with this spot"
          style={[styles.row, { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.text + '22' }]}>
          <View style={[styles.thumb, styles.dashed, { borderColor: theme.text + '40' }]}>
            <SymbolView name={{ ios: 'plus', android: 'add' }} size={20} tintColor={theme.star} />
          </View>
          <ThemedText style={{ fontWeight: '600', color: theme.star }}>New list</ThemedText>
        </Pressable>
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontFamily: fonts.serif, fontSize: 24, lineHeight: 30, fontWeight: '700' },
  card: { borderRadius: 20, flexGrow: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  thumb: { width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  dashed: { borderWidth: 1.5, borderStyle: 'dashed' },
  box: { width: 26, height: 26, borderRadius: 7, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
