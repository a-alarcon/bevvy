import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  View,
} from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SymbolView } from 'expo-symbols';
import { ChipRow } from '@/components/chip-row';
import { escapeLike } from '@/components/spot-picker';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useProfile } from '@/hooks/use-profile';
import { LIST_COLUMNS, spotColor, spotsOf, type List } from '@/lib/lists';
import { showConfirm } from '@/components/dialogs';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

type Spot = { id: string; name: string | null; area: string | null };
const VISIBILITY = [
  { value: 'public', label: 'Public', hint: 'Anyone can find it', icon: { ios: 'globe', android: 'public' } },
  { value: 'mutuals', label: 'Mutuals', hint: 'Only people you follow back', icon: { ios: 'person.2', android: 'group' } },
  { value: 'private', label: 'Only me', hint: 'Only you', icon: { ios: 'lock', android: 'lock' } },
] as const;
type Source = 'bookmarks' | 'visits';

/** New list, or with id, edit one (design p.79–80). placeId starts a new list with that spot on it. */
// shortcut: reorder with up/down buttons instead of drag (no gesture library).
export default function EditListScreen() {
  const { id, placeId } = useLocalSearchParams<{ id?: string; placeId?: string }>();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { userId } = useProfile();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<List['visibility'] | null>('public');
  const [ranked, setRanked] = useState(false);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [query, setQuery] = useState('');
  const [source, setSource] = useState<Source>('bookmarks');
  const [candidates, setCandidates] = useState<Spot[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load the list being edited, or the spot a new list starts with.
  useEffect(() => {
    if (id) {
      supabase
        .from('lists')
        .select(LIST_COLUMNS)
        .eq('id', id)
        .single()
        .then(({ data }) => {
          const l = data as unknown as List | null;
          if (!l) return;
          setName(l.name);
          setDescription(l.description ?? '');
          setVisibility(l.visibility);
          setRanked(l.ranked);
          setSpots(spotsOf(l));
        });
    } else if (placeId) {
      supabase
        .from('places')
        .select('id, name, area')
        .eq('id', placeId)
        .single()
        .then(({ data }) => data && setSpots([{ ...data, name: data.name ?? 'Google Maps spot' }]));
    }
  }, [id, placeId]);

  // Spots to add: search results when typing, else your bookmarks or visited spots.
  useEffect(() => {
    let cancelled = false;
    const q = query.trim();
    const timer = setTimeout(
      async () => {
        let found: Spot[] = [];
        if (q) {
          const { data } = await supabase
            .from('places')
            .select('id, name, area')
            .ilike('name', `%${escapeLike(q)}%`)
            .order('name')
            .limit(20);
          found = data ?? [];
        } else if (source === 'bookmarks') {
          const { data } = await supabase
            .from('bookmarks')
            .select('place:places(id, name, area)')
            .order('created_at', { ascending: false })
            .limit(50);
          found = ((data ?? []) as unknown as { place: Spot | null }[]).flatMap((b) => (b.place ? [b.place] : []));
        } else {
          const { data } = await supabase
            .from('sips')
            .select('place:places(id, name, area)')
            .eq('user_id', userId ?? '')
            .order('sipped_on', { ascending: false })
            .limit(200);
          const seen = new Map<string, Spot>();
          for (const r of (data ?? []) as unknown as { place: Spot | null }[]) if (r.place) seen.set(r.place.id, r.place);
          found = [...seen.values()];
        }
        if (!cancelled) setCandidates(found);
      },
      q ? 300 : 0,
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, source, userId]);

  const onList = new Set(spots.map((s) => s.id));
  const toggleSpot = (s: Spot) => setSpots((prev) => (prev.some((p) => p.id === s.id) ? prev.filter((p) => p.id !== s.id) : [...prev, s]));
  const move = (i: number, by: number) =>
    setSpots((prev) => {
      const next = [...prev];
      const [s] = next.splice(i, 1);
      next.splice(i + by, 0, s);
      return next;
    });

  const ready = !!name.trim() && !!visibility && !busy;

  async function save() {
    if (!ready || !visibility) return;
    setBusy(true);
    setError(null);
    const fields = { name: name.trim(), description: description.trim() || null, visibility, ranked };
    const res = id
      ? await supabase.from('lists').update(fields).eq('id', id).select('id').single()
      : await supabase.from('lists').insert(fields).select('id').single();
    const listId = res.data?.id;
    if (res.error || !listId) {
      setBusy(false);
      setError(res.error?.message ?? 'Could not save the list.');
      return;
    }
    // Write the spots in their current order first, then drop removed ones, so a failed save never empties the list.
    const up = spots.length
      ? await supabase.from('list_spots').upsert(spots.map((s, i) => ({ list_id: listId, place_id: s.id, position: i })))
      : null;
    const gone = up?.error
      ? null
      : spots.length
        ? await supabase
            .from('list_spots')
            .delete()
            .eq('list_id', listId)
            .not('place_id', 'in', `(${spots.map((s) => s.id).join(',')})`)
        : await supabase.from('list_spots').delete().eq('list_id', listId);
    setBusy(false);
    const failed = up?.error ?? gone?.error;
    if (failed) {
      setError(failed.message);
      return;
    }
    if (id) router.back();
    else router.replace({ pathname: '/list/[id]', params: { id: listId } });
  }

  function remove() {
    if (!id) return;
    showConfirm({
      title: 'Delete this list?',
      message: 'The spots stay on Bevvy; only the list goes.',
      confirmLabel: 'Delete list',
      destructive: true,
      onConfirm: async () => {
        const { error } = await supabase.from('lists').delete().eq('id', id);
        if (error) setError(error.message);
        else router.dismissTo({ pathname: '/lists/[id]', params: { id: userId ?? '' } });
      },
    });
  }

  const input = [styles.input, { color: theme.text, backgroundColor: theme.card }];
  const heading = (text: string) => <ThemedText style={styles.heading}>{text}</ThemedText>;
  const spotRow = (s: Spot, right: ReactNode, i: number) => (
    // Rows slide to their new place when moved, and fade in and out when added or removed.
    <Animated.View
      key={s.id}
      layout={LinearTransition.duration(200).easing(Easing.out(Easing.cubic))}
      entering={FadeIn.duration(180)}
      exiting={FadeOut.duration(150)}
      style={[styles.spot, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.text + '22' }]}>
      <View style={[styles.square, { backgroundColor: spotColor(theme, s.id) }]} />
      <View style={styles.flex}>
        <ThemedText style={{ fontWeight: '600' }} numberOfLines={1}>
          {s.name}
        </ThemedText>
        {s.area && (
          <ThemedText type="small" numberOfLines={1}>
            {s.area}
          </ThemedText>
        )}
      </View>
      {right}
    </Animated.View>
  );

  return (
    <ThemedView style={styles.flex}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" style={[styles.pill, { backgroundColor: theme.card }]}>
          <ThemedText>Cancel</ThemedText>
        </Pressable>
        <ThemedText style={styles.headerTitle}>{id ? 'Edit list' : 'New list'}</ThemedText>
        <Pressable
          onPress={save}
          disabled={!ready}
          accessibilityRole="button"
          accessibilityState={{ disabled: !ready, busy }}
          style={[styles.pill, { backgroundColor: theme.primary, opacity: ready ? 1 : 0.5 }]}>
          {busy ? (
            <ActivityIndicator color={theme.onPrimary} />
          ) : (
            <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>{id ? 'Save' : 'Create'}</ThemedText>
          )}
        </Pressable>
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 40 }]} keyboardShouldPersistTaps="handled">
          {error && (
            <ThemedText type="small" style={{ color: theme.error, opacity: 1 }} accessibilityRole="alert">
              {error}
            </ThemedText>
          )}
          {heading('Name')}
          <TextInput
            style={input}
            value={name}
            onChangeText={setName}
            maxLength={60}
            placeholder="e.g. Best ube in Manila"
            placeholderTextColor={theme.text + '66'}
            accessibilityLabel="List name"
          />
          {heading('Description')}
          <TextInput
            style={[input, styles.multi]}
            value={description}
            onChangeText={setDescription}
            maxLength={200}
            multiline
            placeholder="Optional"
            placeholderTextColor={theme.text + '66'}
            accessibilityLabel="Description"
          />

          {heading('Who can see it')}
          {/* Radio cards with icons, like Log a sip's Visibility (design p.80). */}
          <View style={[styles.card, { backgroundColor: theme.card }]} accessibilityRole="radiogroup" accessibilityLabel="Who can see it">
            {VISIBILITY.map((o, i) => {
              const on = visibility === o.value;
              return (
                <Pressable
                  key={o.value}
                  onPress={() => setVisibility(o.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  style={[styles.spot, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.text + '22' }]}>
                  <SymbolView name={o.icon} size={20} tintColor={theme.text} />
                  <View style={styles.flex}>
                    <ThemedText style={{ fontWeight: '600' }}>{o.label}</ThemedText>
                    <ThemedText type="small">{o.hint}</ThemedText>
                  </View>
                  <View
                    style={[
                      styles.radio,
                      on ? { backgroundColor: theme.primary, borderColor: theme.primary } : { borderColor: theme.text + '33' },
                    ]}>
                    {on && <ThemedText style={{ color: theme.onPrimary, fontSize: 13, lineHeight: 16, fontWeight: '700' }}>✓</ThemedText>}
                  </View>
                </Pressable>
              );
            })}
          </View>

          <View style={[styles.card, styles.switchRow, { backgroundColor: theme.card }]}>
            <View style={styles.flex}>
              <ThemedText style={{ fontWeight: '600' }}>Ranked list</ThemedText>
              <ThemedText type="small">Number the spots, like a Top 10</ThemedText>
            </View>
            <Switch value={ranked} onValueChange={setRanked} trackColor={{ true: theme.drink.matcha }} accessibilityLabel="Ranked list" />
          </View>

          {spots.length > 0 && (
            <>
              {heading(`On this list · ${spots.length}`)}
              <Animated.View
                layout={LinearTransition.duration(200).easing(Easing.out(Easing.cubic))}
                style={[styles.card, { backgroundColor: theme.card }]}>
                {spots.map((s, i) =>
                  spotRow(
                    s,
                    <View style={styles.row}>
                      {ranked && <ThemedText style={[styles.rank, { color: theme.pink }]}>{i + 1}</ThemedText>}
                      <Pressable
                        onPress={() => move(i, -1)}
                        disabled={i === 0}
                        accessibilityRole="button"
                        accessibilityLabel={`Move ${s.name} up`}
                        hitSlop={6}
                        style={{ opacity: i === 0 ? 0.25 : 1 }}>
                        <ThemedText style={styles.icon}>↑</ThemedText>
                      </Pressable>
                      <Pressable
                        onPress={() => move(i, 1)}
                        disabled={i === spots.length - 1}
                        accessibilityRole="button"
                        accessibilityLabel={`Move ${s.name} down`}
                        hitSlop={6}
                        style={{ opacity: i === spots.length - 1 ? 0.25 : 1 }}>
                        <ThemedText style={styles.icon}>↓</ThemedText>
                      </Pressable>
                      <Pressable
                        onPress={() => toggleSpot(s)}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${s.name}`}
                        hitSlop={6}>
                        <ThemedText style={[styles.icon, { color: theme.error }]}>✕</ThemedText>
                      </Pressable>
                    </View>,
                    i,
                  ),
                )}
              </Animated.View>
            </>
          )}

          {heading('Add spots')}
          <TextInput
            style={input}
            value={query}
            onChangeText={setQuery}
            placeholder="Search cafes"
            placeholderTextColor={theme.text + '66'}
            autoCorrect={false}
            clearButtonMode="while-editing"
            accessibilityLabel="Search cafes to add"
          />
          {!query.trim() && (
            <ChipRow
              label="Suggestions"
              options={[
                { value: 'bookmarks', label: 'From Want to try' },
                { value: 'visits', label: 'From my visits' },
              ]}
              value={source}
              onChange={(v) => v && setSource(v)}
            />
          )}
          {candidates.length === 0 ? (
            <ThemedText type="small">
              {query.trim() ? 'No cafes match.' : source === 'bookmarks' ? 'Nothing in Want to try yet.' : 'No visits yet.'}
            </ThemedText>
          ) : (
            <View style={[styles.card, { backgroundColor: theme.card }]}>
              {candidates.map((s, i) => {
                const on = onList.has(s.id);
                return (
                  <Pressable key={s.id} onPress={() => toggleSpot(s)} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
                    {spotRow(
                      s,
                      <View
                        style={[
                          styles.check,
                          on ? { backgroundColor: theme.drink.matcha } : { borderWidth: 1.5, borderColor: theme.text + '44' },
                        ]}>
                        {on && <ThemedText style={{ color: theme.paper, fontWeight: '700' }}>✓</ThemedText>}
                      </View>,
                      i,
                    )}
                  </Pressable>
                );
              })}
            </View>
          )}

          {id && (
            <Pressable onPress={remove} accessibilityRole="button" style={styles.delete}>
              <ThemedText style={{ color: theme.error }}>Delete list</ThemedText>
            </Pressable>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 8 },
  headerTitle: { fontFamily: fonts.serif, fontSize: 18, fontWeight: '600' },
  pill: { minWidth: 76, minHeight: 40, paddingHorizontal: 16, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  container: { gap: 10, padding: 20 },
  heading: { fontFamily: fonts.serif, fontSize: 18, fontWeight: '600', marginTop: 8 },
  input: { fontFamily: fonts.sans, fontSize: 17, borderRadius: 14, padding: 14 },
  multi: { minHeight: 80, textAlignVertical: 'top' },
  card: { borderRadius: 18, paddingHorizontal: 14, paddingVertical: 4 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, marginTop: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  spot: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  square: { width: 44, height: 44, borderRadius: 10 },
  rank: { fontFamily: fonts.serif, fontSize: 18 },
  icon: { fontSize: 18, fontWeight: '600' },
  check: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  delete: { alignSelf: 'center', padding: 16, marginTop: 10 },
});
