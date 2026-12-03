import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ChipRow } from '@/components/chip-row';
import { PhotoPicker } from '@/components/photo-picker';
import { StarRating } from '@/components/star-rating';
import { ThemedText } from '@/components/themed-text';
import type { PhotoDraft } from '@/lib/photos';
import { fonts, useTheme } from '@/theme';

// Values match the database enums in supabase/migrations.
export const DRINK_TYPES = [
  { value: 'matcha', label: 'Matcha' },
  { value: 'ube', label: 'Ube' },
  { value: 'hojicha', label: 'Hojicha' },
  { value: 'coffee', label: 'Coffee' },
  { value: 'milk_tea', label: 'Milk Tea' },
  { value: 'fruit_tea', label: 'Fruit Tea' },
  { value: 'tea', label: 'Tea' },
] as const;
export const VISIBILITY = [
  { value: 'public', label: 'Public' },
  { value: 'mutuals', label: 'Mutuals' },
  { value: 'private', label: 'Only me' },
] as const;
export const ORDER_METHODS = [
  { value: 'dine_in', label: 'Dine-in' },
  { value: 'takeout', label: 'Takeout' },
  { value: 'delivery', label: 'Delivery' },
] as const;

type DrinkType = (typeof DRINK_TYPES)[number]['value'];
type Visibility = (typeof VISIBILITY)[number]['value'];
type OrderMethod = (typeof ORDER_METHODS)[number]['value'];

/** The sips columns this form edits, in database shape. */
export type SipFields = {
  drink_name: string;
  drink_type: DrinkType;
  taste: number;
  value: number;
  ambiance: number | null;
  notes: string | null;
  visibility: Visibility;
  order_method: OrderMethod | null;
};

/**
 * Drink, ratings, notes and visibility, shared by Log a sip and Edit sip.
 * onSubmit returns an error message, or null when saved.
 */
export function SipForm({
  initial,
  initialPhotos = [],
  submitLabel,
  onSubmit,
}: {
  initial?: SipFields;
  initialPhotos?: PhotoDraft[];
  submitLabel: string;
  onSubmit: (fields: SipFields, photos: PhotoDraft[]) => Promise<string | null>;
}) {
  const theme = useTheme();
  const [drinkName, setDrinkName] = useState(initial?.drink_name ?? '');
  const [drinkType, setDrinkType] = useState<DrinkType | null>(initial?.drink_type ?? null);
  // numeric columns can arrive as strings from the database; StarRating needs numbers.
  const [taste, setTaste] = useState<number | null>(initial ? Number(initial.taste) : null);
  const [value, setValue] = useState<number | null>(initial ? Number(initial.value) : null);
  const [ambiance, setAmbiance] = useState<number | null>(initial?.ambiance != null ? Number(initial.ambiance) : null);
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [visibility, setVisibility] = useState<Visibility>(initial?.visibility ?? 'public');
  const [orderMethod, setOrderMethod] = useState<OrderMethod | null>(initial?.order_method ?? null);
  const [photos, setPhotos] = useState(initialPhotos);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = !!drinkName.trim() && !!drinkType && taste !== null && value !== null && !busy;

  async function submit() {
    // Real checks, not `x!`: the React Compiler can read those while rendering.
    if (!drinkType || taste === null || value === null) return;
    setBusy(true);
    setError(null);
    const message = await onSubmit({
      drink_name: drinkName.trim(),
      drink_type: drinkType,
      taste,
      value,
      ambiance,
      notes: notes.trim() || null,
      visibility,
      order_method: orderMethod,
    }, photos);
    setBusy(false);
    setError(message);
  }

  const input = [styles.input, { backgroundColor: theme.paper, color: theme.text, borderColor: theme.text + '33' }];

  return (
    <>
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

      <PhotoPicker photos={photos} onChange={setPhotos} />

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
      <ChipRow label="Who can see this" options={VISIBILITY} value={visibility} onChange={(v) => v && setVisibility(v)} />

      {error && (
        <ThemedText type="small" style={{ color: theme.error, opacity: 1 }} accessibilityRole="alert">
          {error}
        </ThemedText>
      )}

      <Pressable
        onPress={submit}
        disabled={!canSubmit}
        accessibilityRole="button"
        accessibilityState={{ disabled: !canSubmit, busy }}
        style={[styles.button, { backgroundColor: theme.primary, opacity: canSubmit ? 1 : 0.5 }]}>
        {busy ? (
          <ActivityIndicator color={theme.onPrimary} />
        ) : (
          <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>{submitLabel}</ThemedText>
        )}
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  input: { fontFamily: fonts.sans, fontSize: 17, borderWidth: 1, borderRadius: 12, padding: 14 },
  notes: { minHeight: 100, textAlignVertical: 'top' },
  button: { minHeight: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
});
