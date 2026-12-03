import { useState } from 'react';
import { SymbolView } from 'expo-symbols';
import type { ReactNode } from 'react';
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
  { value: 'public', label: 'Public', hint: 'Anyone can see this on Feed', icon: { ios: 'globe', android: 'public' } },
  { value: 'mutuals', label: 'Mutuals', hint: 'Only people you follow back', icon: { ios: 'person.2', android: 'group' } },
  { value: 'private', label: 'Only me', hint: 'Only you', icon: { ios: 'lock', android: 'lock' } },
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
const MAX_NOTES = 2000; // shortcut: the design shows 0/500; kept at 2000 so older, longer notes still fit when edited.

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
  header,
  children,
}: {
  initial?: SipFields;
  initialPhotos?: PhotoDraft[];
  /** Starts a new sip with this drink, e.g. "Log this drink" on a drink page. */
  prefill?: { drink_name: string; drink_type: string | null };
  submitLabel: string;
  onSubmit: (fields: SipFields, photos: PhotoDraft[]) => Promise<string | null>;
  /** Drawn first, with a way to post from it (Log a sip's Cancel/Post bar). */
  header?: (post: { submit: () => void; ready: boolean; busy: boolean }) => ReactNode;
  /** Drawn after the header, before the fields (Log a sip's spot and event). */
  children?: ReactNode;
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
  const card = [styles.card, { backgroundColor: theme.paper }];
  const line = { height: StyleSheet.hairlineWidth, backgroundColor: theme.text + '22' };

  return (
    <>
      {header?.({ submit, ready: canSubmit, busy })}
      {children}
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

      <ChipRow label="Type" options={DRINK_TYPES} value={drinkType} onChange={setDrinkType} />

      <View style={styles.field}>
        <ThemedText style={styles.heading}>Rating</ThemedText>
        <View style={card}>
          <StarRating label="Taste" value={taste} onChange={setTaste} />
          <View style={line} />
          <StarRating label="Value for money" value={value} onChange={setValue} />
          <View style={line} />
          <StarRating label="Ambiance · optional" value={ambiance} onChange={setAmbiance} />
        </View>
      </View>

      <TagPicker label="Flavor" options={FLAVORS} value={flavors} onChange={setFlavors} max={MAX_FLAVORS} />

      <View style={styles.field}>
        <ThemedText style={styles.heading}>Review</ThemedText>
        <View style={[card, styles.review]}>
          <TextInput
            style={[styles.notes, { color: theme.text }]}
            value={notes}
            onChangeText={setNotes}
            placeholder="How was it?"
            placeholderTextColor={theme.text + '66'}
            multiline
            maxLength={MAX_NOTES}
            accessibilityLabel="Review"
          />
          <ThemedText type="small" style={styles.counter}>
            {notes.length} / {MAX_NOTES}
          </ThemedText>
        </View>
      </View>

      <PhotoPicker photos={photos} onChange={setPhotos} />

      <View style={styles.field}>
        <ThemedText style={styles.heading}>Sip details</ThemedText>
        <View style={card}>
          <View style={styles.row}>
            <DateField label="Date" value={day} onChange={setDay} />
          </View>
          <View style={line} />
          <View style={[styles.row, styles.field]}>
            <ThemedText>Order method · optional</ThemedText>
            <Segmented
              label="Order"
              options={ORDER_METHODS}
              value={orderMethod}
              onChange={setOrderMethod}
              optional
              style={{ backgroundColor: theme.text + '0D' }}
            />
          </View>
          <View style={line} />
          <View style={[styles.row, styles.priceRow]}>
            <ThemedText style={styles.flex}>Price · optional</ThemedText>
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
            <ThemedText type="small" style={{ color: theme.error, opacity: 1, paddingBottom: 10 }}>
              Enter a price like 185 or 185.50.
            </ThemedText>
          )}
        </View>
      </View>

      <View style={styles.field} accessibilityRole="radiogroup" accessibilityLabel="Visibility">
        <ThemedText style={styles.heading}>Visibility</ThemedText>
        <View style={card}>
          {VISIBILITY.map((o, i) => {
            const on = visibility === o.value;
            return (
              <Pressable
                key={o.value}
                onPress={() => setVisibility(o.value)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                style={[
                  styles.row,
                  styles.radioRow,
                  i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.text + '22' },
                ]}>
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
      </View>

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
  flex: { flex: 1 },
  field: { gap: 8 },
  heading: { fontFamily: fonts.serif, fontSize: 20, lineHeight: 26, fontWeight: '700' },
  input: { fontFamily: fonts.sans, fontSize: 17, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14 },
  card: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 4 },
  row: { paddingVertical: 10 },
  review: { paddingVertical: 12 },
  notes: { fontFamily: fonts.sans, fontSize: 17, minHeight: 100, textAlignVertical: 'top', padding: 0 },
  counter: { alignSelf: 'flex-end', opacity: 0.5 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 0 },
  priceInput: { minWidth: 70, textAlign: 'right', fontFamily: fonts.sans, fontSize: 17, paddingVertical: 12 },
  radioRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  button: { minHeight: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
});
