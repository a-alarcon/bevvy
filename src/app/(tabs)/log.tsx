import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChipRow } from '@/components/chip-row';
import { GoogleAttribution } from '@/components/google-attribution';
import { SpotPicker, type Place } from '@/components/spot-picker';
import { StarRating } from '@/components/star-rating';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

// Values match the database enums in supabase/migrations.
const DRINK_TYPES = [
  { value: 'matcha', label: 'Matcha' },
  { value: 'ube', label: 'Ube' },
  { value: 'hojicha', label: 'Hojicha' },
  { value: 'coffee', label: 'Coffee' },
  { value: 'milk_tea', label: 'Milk Tea' },
  { value: 'fruit_tea', label: 'Fruit Tea' },
  { value: 'tea', label: 'Tea' },
] as const;
const VISIBILITY = [
  { value: 'public', label: 'Public' },
  { value: 'mutuals', label: 'Mutuals' },
  { value: 'private', label: 'Only me' },
] as const;
const ORDER_METHODS = [
  { value: 'dine_in', label: 'Dine-in' },
  { value: 'takeout', label: 'Takeout' },
  { value: 'delivery', label: 'Delivery' },
] as const;

type DrinkType = (typeof DRINK_TYPES)[number]['value'];
type Visibility = (typeof VISIBILITY)[number]['value'];
type OrderMethod = (typeof ORDER_METHODS)[number]['value'];

// shortcut: no photos, flavor tags, events, vendors or date picker yet (date = today); add with later build steps.
export default function LogScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [place, setPlace] = useState<Place | null>(null);
  const [drinkName, setDrinkName] = useState('');
  const [drinkType, setDrinkType] = useState<DrinkType | null>(null);
  const [taste, setTaste] = useState<number | null>(null);
  const [value, setValue] = useState<number | null>(null);
  const [ambiance, setAmbiance] = useState<number | null>(null);
  const [notes, setNotes] = useState('');
  const [visibility, setVisibility] = useState<Visibility>('public');
  const [orderMethod, setOrderMethod] = useState<OrderMethod | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { placeId } = useLocalSearchParams<{ placeId?: string }>();

  // "Log a sip" on a cafe page opens this tab with that spot already picked.
  useEffect(() => {
    if (!placeId) return;
    let cancelled = false;
    supabase
      .from('places')
      .select('id, name, area, google_place_id')
      .eq('id', placeId)
      .single()
      .then(({ data }) => {
        // Google spots have no stored name; leave those for the picker.
        if (!cancelled && data?.name) setPlace({ id: data.id, name: data.name, area: data.area, fromGoogle: false });
      });
    return () => {
      cancelled = true;
    };
  }, [placeId]);

  const canPost = !!place && !!drinkName.trim() && !!drinkType && taste !== null && value !== null && !busy;

  function reset() {
    setPlace(null);
    setDrinkName('');
    setDrinkType(null);
    setTaste(null);
    setValue(null);
    setAmbiance(null);
    setNotes('');
    setVisibility('public');
    setOrderMethod(null);
  }

  async function post() {
    // A real check, not `place!`: the React Compiler reads `place.id` while rendering if it thinks place can't be null.
    if (!place) return;
    setBusy(true);
    setError(null);
    const { error } = await supabase.from('sips').insert({
      place_id: place.id,
      drink_name: drinkName.trim(),
      drink_type: drinkType,
      taste,
      value,
      ambiance,
      notes: notes.trim() || null,
      visibility,
      order_method: orderMethod,
    });
    setBusy(false);
    if (error) return setError(error.message);
    reset();
    router.setParams({ placeId: undefined }); // so the same cafe can prefill again next time
    router.navigate('/profile');
  }

  const input = [styles.input, { backgroundColor: theme.paper, color: theme.text, borderColor: theme.text + '33' }];

  return (
    <ThemedView style={styles.flex}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.container, { paddingTop: insets.top + 16 }]}
          keyboardShouldPersistTaps="handled">
          <ThemedText type="title">Log a sip</ThemedText>

          {!place ? (
            <>
              <ThemedText type="small">Where did you get it?</ThemedText>
              <SpotPicker onPick={setPlace} />
            </>
          ) : (
            <>
              <View style={[styles.card, { backgroundColor: theme.card }]}>
                <View style={styles.flex}>
                  <ThemedText style={{ fontWeight: '600' }}>{place.name}</ThemedText>
                  {place.area && <ThemedText type="small">{place.area}</ThemedText>}
                  {place.fromGoogle && <GoogleAttribution />}
                </View>
                <Pressable onPress={() => setPlace(null)} accessibilityRole="button" accessibilityLabel="Change spot" hitSlop={8}>
                  <ThemedText type="small">Change</ThemedText>
                </Pressable>
              </View>

              <View style={styles.field}>
                <ThemedText style={{ fontWeight: '600' }}>Drink</ThemedText>
                <TextInput
                  style={input}
                  value={drinkName}
                  onChangeText={setDrinkName}
                  placeholder="e.g. Iced strawberry matcha"
                  placeholderTextColor={theme.text + '66'}
                  maxLength={80}
                  accessibilityLabel="Drink name"
                />
              </View>

              <ChipRow label="Type" options={DRINK_TYPES} value={drinkType} onChange={setDrinkType} />
              <StarRating label="Taste" value={taste} onChange={setTaste} />
              <StarRating label="Value" value={value} onChange={setValue} />
              <StarRating label="Ambiance (optional)" value={ambiance} onChange={setAmbiance} />

              <View style={styles.field}>
                <ThemedText style={{ fontWeight: '600' }}>Notes</ThemedText>
                <TextInput
                  style={[input, styles.notes]}
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="How was it?"
                  placeholderTextColor={theme.text + '66'}
                  multiline
                  maxLength={2000}
                  accessibilityLabel="Notes"
                />
              </View>

              <ChipRow label="Order" options={ORDER_METHODS} value={orderMethod} onChange={setOrderMethod} optional />
              <ChipRow
                label="Who can see this"
                options={VISIBILITY}
                value={visibility}
                onChange={(v) => v && setVisibility(v)}
              />

              {error && (
                <ThemedText type="small" style={{ color: theme.error, opacity: 1 }} accessibilityRole="alert">
                  {error}
                </ThemedText>
              )}

              <Pressable
                onPress={post}
                disabled={!canPost}
                accessibilityRole="button"
                accessibilityState={{ disabled: !canPost, busy }}
                style={[styles.button, { backgroundColor: theme.primary, opacity: canPost ? 1 : 0.5 }]}>
                {busy ? (
                  <ActivityIndicator color={theme.onPrimary} />
                ) : (
                  <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>Post sip</ThemedText>
                )}
              </Pressable>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 20, padding: 20, paddingBottom: 120 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14 },
  field: { gap: 8 },
  input: { fontFamily: fonts.sans, fontSize: 17, borderWidth: 1, borderRadius: 12, padding: 14 },
  notes: { minHeight: 100, textAlignVertical: 'top' },
  button: { minHeight: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
});
