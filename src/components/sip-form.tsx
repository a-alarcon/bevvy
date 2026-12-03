import { useState } from 'react';
import { ActivityIndicator, StyleSheet, TextInput, View } from 'react-native';

import { Pressable } from '@/components/pressable';
import { ChipRow } from '@/components/chip-row';
import { DateField, toDay } from '@/components/date-field';
import { PhotoPicker } from '@/components/photo-picker';
import { StarRating } from '@/components/star-rating';
import { TagPicker } from '@/components/tag-picker';
import { FieldLabel } from '@/components/field-label';
import { Segmented } from '@/components/segmented';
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

// Shown as chips; saved as plain text in sips.flavors (max 8, checked by the database).
export const FLAVORS = [
  'Creamy',
  'Milky',
  'Not too sweet',
  'Sweet',
  'Bitter',
  'Earthy',
  'Grassy',
  'Nutty',
  'Toasty',
  'Fruity',
  'Floral',
  'Smooth',
  'Strong',
  'Rich',
  'Refreshing',
] as const;
const MAX_FLAVORS = 8;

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
  flavors: string[];
  price: number | null;
  sipped_on: string; // 'YYYY-MM-DD'
};

/**
 * Drink, ratings, notes and visibility, shared by Log a sip and Edit sip.
 * onSubmit returns an error message, or null when saved.
 */
export function SipForm({
  initial,
  initialPhotos = [],
  prefill,
  submitLabel,
  onSubmit,
}: {
  initial?: SipFields;
  initialPhotos?: PhotoDraft[];
  /** Starts a new sip with this drink, e.g. "Log this drink" on a drink page. */
  prefill?: { drink_name: string; drink_type: string | null };
  submitLabel: string;
  onSubmit: (fields: SipFields, photos: PhotoDraft[]) => Promise<string | null>;
}) {
  const theme = useTheme();
  const [drinkName, setDrinkName] = useState(initial?.drink_name ?? prefill?.drink_name ?? '');
  const [drinkType, setDrinkType] = useState<DrinkType | null>(
    initial?.drink_type ?? (DRINK_TYPES.find((d) => d.value === prefill?.drink_type)?.value || null),
  );
  // numeric columns can arrive as strings from the database; StarRating needs numbers.
  const [taste, setTaste] = useState<number | null>(initial ? Number(initial.taste) : null);
  const [value, setValue] = useState<number | null>(initial ? Number(initial.value) : null);
  const [ambiance, setAmbiance] = useState<number | null>(initial?.ambiance != null ? Number(initial.ambiance) : null);
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [visibility, setVisibility] = useState<Visibility>(initial?.visibility ?? 'public');
  const [orderMethod, setOrderMethod] = useState<OrderMethod | null>(initial?.order_method ?? null);
  const [photos, setPhotos] = useState(initialPhotos);
  const [flavors, setFlavors] = useState<string[]>(initial?.flavors ?? []);
  const [price, setPrice] = useState(initial?.price != null ? String(Number(initial.price)) : '');
  const [day, setDay] = useState(initial?.sipped_on ?? toDay(new Date()));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const priceValue = price.trim() ? Number(price.replace(/,/g, '')) : null;
  const priceOk = priceValue === null || (Number.isFinite(priceValue) && priceValue >= 0 && priceValue < 100000);
  const canSubmit = !!drinkName.trim() && !!drinkType && taste !== null && value !== null && priceOk && !busy;

  async function submit() {
    // Real checks, not `x!`: the React Compiler can read those while rendering.
    if (!drinkType || taste === null || value === null) return;
    setBusy(true);
    setError(null);
    const message = await onSubmit(
      {
        drink_name: drinkName.trim(),
        drink_type: drinkType,
        taste,
        value,
        ambiance,
        notes: notes.trim() || null,
        visibility,
        order_method: orderMethod,
        flavors,
        price: priceValue === null ? null : Math.round(priceValue * 100) / 100,
        sipped_on: day,
      },
      photos,
    );
    setBusy(false);
    setError(message);
  }

  const input = [styles.input, { backgroundColor: theme.paper, color: theme.text }];

  return (
    <>
      <View style={styles.field}>
        <FieldLabel>Drink</FieldLabel>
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
      <TagPicker label="Flavor" options={FLAVORS} value={flavors} onChange={setFlavors} max={MAX_FLAVORS} />

      <View style={styles.field}>
        <FieldLabel>Notes</FieldLabel>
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

      <View style={styles.field}>
        <FieldLabel>Price · optional</FieldLabel>
        <View style={[input, styles.priceRow]}>
          <ThemedText style={{ opacity: 0.6 }}>₱</ThemedText>
          <TextInput
            style={[styles.priceInput, { color: theme.text }]}
            value={price}
            onChangeText={(t) => setPrice(t.replace(/[^0-9.,]/g, ''))}
            placeholder="185"
            placeholderTextColor={theme.text + '66'}
            keyboardType="decimal-pad"
            accessibilityLabel="Price in pesos"
          />
        </View>
        {!priceOk && (
          <ThemedText type="small" style={{ color: theme.error, opacity: 1 }}>
            Enter a price like 185 or 185.50.
          </ThemedText>
        )}
      </View>

      <DateField label="When" value={day} onChange={setDay} />

      <View style={styles.field}>
        <FieldLabel>Order · optional</FieldLabel>
        <Segmented label="Order" options={ORDER_METHODS} value={orderMethod} onChange={setOrderMethod} optional />
      </View>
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
  input: { fontFamily: fonts.sans, fontSize: 17, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14 },
  notes: { minHeight: 100, textAlignVertical: 'top' },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 0 },
  priceInput: { flex: 1, fontFamily: fonts.sans, fontSize: 17, paddingVertical: 14 },
  button: { minHeight: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
});
