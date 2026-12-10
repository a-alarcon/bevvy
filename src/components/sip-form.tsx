import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { SymbolView } from 'expo-symbols';
import {
  ActivityIndicator,
  Keyboard,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
  type StyleProp,
  type TextStyle,
} from 'react-native';

import { Pressable } from '@/components/pressable';
import { ChipRow } from '@/components/chip-row';
import { DateField, toDay } from '@/components/date-field';
import { PhotoPicker } from '@/components/photo-picker';
import { StarRating } from '@/components/star-rating';
import { TagPicker } from '@/components/tag-picker';
import { FieldLabel } from '@/components/field-label';
import { FriendsPicker } from '@/components/friends-picker';
import { Segmented } from '@/components/segmented';
import { ThemedText } from '@/components/themed-text';
import { useProfile } from '@/hooks/use-profile';
import type { PhotoDraft } from '@/lib/photos';
import type { ExtraDrink } from '@/lib/reviews';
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
  { value: 'chocolate', label: 'Chocolate' },
  { value: 'horchata', label: 'Horchata' },
  { value: 'cold_brew', label: 'Cold Brew' },
  { value: 'frappe', label: 'Frappe' },
  { value: 'soda', label: 'Soda' },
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

// How it was ordered (all optional), summed up as "Most ordered" on drink pages.
export const SERVED = [
  { value: 'iced', label: 'Iced' },
  { value: 'hot', label: 'Hot' },
] as const;
export const MILKS = [
  { value: 'regular', label: 'Regular milk' },
  { value: 'oat', label: 'Oat milk' },
  { value: 'almond', label: 'Almond milk' },
  { value: 'soy', label: 'Soy milk' },
  { value: 'coconut', label: 'Coconut milk' },
  { value: 'none', label: 'No milk' },
] as const;
export const SWEETNESS = [
  { value: '0', label: '0%' },
  { value: '25', label: '25%' },
  { value: '50', label: '50%' },
  { value: '75', label: '75%' },
  { value: '100', label: '100%' },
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
const MAX_EXTRA_DRINKS = 5; // six drinks in one post; the database checks the same limit
let nextDrinkKey = 0; // stable keys for added drinks, so removing one doesn't reset the others
const CARD_GAP = 10;
const SCREEN_PADDING = 20; // Log a sip and Edit sip both pad the form by 20
const REVIEW_MODES = [
  { value: 'all', label: 'One review' },
  { value: 'each', label: 'Review each' },
] as const;
const MAX_NOTES = 2000; // shortcut: the design shows 0/500; kept at 2000 so older, longer notes still fit when edited.

type DrinkType = (typeof DRINK_TYPES)[number]['value'];
type Visibility = (typeof VISIBILITY)[number]['value'];
type OrderMethod = (typeof ORDER_METHODS)[number]['value'];
type Served = (typeof SERVED)[number]['value'];
type Milk = (typeof MILKS)[number]['value'];
type Sweetness = (typeof SWEETNESS)[number]['value'];

/** One drink as typed into the form. price is the text in the box. */
type DrinkFields = {
  name: string;
  type: DrinkType | null;
  taste: number | null;
  value: number | null;
  notes: string;
  served: Served | null;
  milk: Milk | null;
  sweetness: Sweetness | null;
  flavors: string[];
  price: string;
};
type DrinkDraft = DrinkFields & { key: number };
const EMPTY_DRINK: DrinkFields = {
  name: '',
  type: null,
  taste: null,
  value: null,
  notes: '',
  served: null,
  milk: null,
  sweetness: null,
  flavors: [],
  price: '',
};

/** '' is no price; '1,250' is 1250; anything else comes back NaN and fails priceOk. */
const parsePrice = (text: string) => (text.trim() ? Number(text.replace(/,/g, '')) : null);
const priceOk = (p: number | null) => p === null || (Number.isFinite(p) && p >= 0 && p < 100000);
const centavos = (p: number | null) => (p === null ? null : Math.round(p * 100) / 100);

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
  served: Served | null;
  milk: Milk | null;
  sweetness: number | null; // 0, 25, 50, 75 or 100
  flavors: string[];
  price: number | null;
  per_drink: boolean; // each extra drink has its own rating and notes
  extra_drinks: ExtraDrink[]; // drinks 2+ in this post
  tagged: string[]; // people you follow, mentioned on the post
  invited: string[]; // people asked to cross-post it; who accepted is theirs to set, so it isn't here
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
  menu = [],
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
  /** Drink names at this spot (its menu, then what people logged), offered under each Drink field. */
  menu?: string[];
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
  const { profile } = useProfile();
  // A new sip starts on your default from Account settings.
  const [visibility, setVisibility] = useState<Visibility>(initial?.visibility ?? profile?.default_visibility ?? 'public');
  const [orderMethod, setOrderMethod] = useState<OrderMethod | null>(initial?.order_method ?? null);
  const [served, setServed] = useState<Served | null>(initial?.served ?? null);
  const [milk, setMilk] = useState<Milk | null>(initial?.milk ?? null);
  const [sweetness, setSweetness] = useState<Sweetness | null>(
    initial?.sweetness != null ? (String(initial.sweetness) as Sweetness) : null,
  );
  const [photos, setPhotos] = useState(initialPhotos);
  const [extras, setExtras] = useState<DrinkDraft[]>(() =>
    (initial?.extra_drinks ?? []).map((d) => ({
      key: nextDrinkKey++,
      name: d.drink_name,
      type: d.drink_type as DrinkType,
      taste: d.taste ?? null,
      value: d.value ?? null,
      notes: d.notes ?? '',
      served: (d.served as Served | null | undefined) ?? null,
      milk: (d.milk as Milk | null | undefined) ?? null,
      sweetness: d.sweetness != null ? (String(d.sweetness) as Sweetness) : null,
      flavors: d.flavors ?? [],
      price: d.price != null ? String(Number(d.price)) : '',
    })),
  );
  const [perDrink, setPerDrink] = useState(initial?.per_drink ?? false);
  const [people, setPeople] = useState({ tagged: initial?.tagged ?? [], invited: initial?.invited ?? [] });
  const eachRated = extras.length > 0 && perDrink;
  const updateExtra = (key: number, patch: Partial<DrinkFields>) =>
    setExtras((xs) => xs.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const [flavors, setFlavors] = useState<string[]>(initial?.flavors ?? []);
  const [price, setPrice] = useState(initial?.price != null ? String(Number(initial.price)) : '');
  const [day, setDay] = useState(initial?.sipped_on ?? toDay(new Date()));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The first drink lives in the post's own columns; in the carousel it's edited like the others.
  const first: DrinkFields = { name: drinkName, type: drinkType, taste, value, notes, served, milk, sweetness, flavors, price };
  function setFirst(p: Partial<DrinkFields>) {
    if (p.name !== undefined) setDrinkName(p.name);
    if (p.type !== undefined) setDrinkType(p.type);
    if (p.taste !== undefined) setTaste(p.taste);
    if (p.value !== undefined) setValue(p.value);
    if (p.notes !== undefined) setNotes(p.notes);
    if (p.served !== undefined) setServed(p.served);
    if (p.milk !== undefined) setMilk(p.milk);
    if (p.sweetness !== undefined) setSweetness(p.sweetness);
    if (p.flavors !== undefined) setFlavors(p.flavors);
    if (p.price !== undefined) setPrice(p.price);
  }

  // Swipeable cards, one per drink, when each drink is reviewed on its own.
  const { width: screenWidth } = useWindowDimensions();
  const cardWidth = screenWidth - SCREEN_PADDING * 2 - 28; // leaves a peek of the next card
  const carousel = useRef<ComponentRef<typeof ScrollView>>(null);
  const showNewDrink = useRef(false);
  const [page, setPage] = useState(0);

  const priceValue = parsePrice(price);
  const extrasOk = extras.every(
    (x) => !!x.name.trim() && !!x.type && (!eachRated || (x.taste !== null && x.value !== null && priceOk(parsePrice(x.price)))),
  );
  const canSubmit = !!drinkName.trim() && !!drinkType && taste !== null && value !== null && priceOk(priceValue) && extrasOk && !busy;

  function addDrink() {
    showNewDrink.current = true;
    setExtras((xs) => [...xs, { key: nextDrinkKey++, ...EMPTY_DRINK }]);
  }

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
        served,
        milk,
        sweetness: sweetness === null ? null : Number(sweetness),
        flavors,
        price: centavos(priceValue),
        per_drink: eachRated,
        extra_drinks: extras.flatMap((x) =>
          x.type
            ? [
                eachRated
                  ? {
                      drink_name: x.name.trim(),
                      drink_type: x.type,
                      taste: x.taste,
                      value: x.value,
                      notes: x.notes.trim() || null,
                      served: x.served,
                      milk: x.milk,
                      sweetness: x.sweetness === null ? null : Number(x.sweetness),
                      flavors: x.flavors,
                      price: centavos(parsePrice(x.price)),
                    }
                  : { drink_name: x.name.trim(), drink_type: x.type },
              ]
            : [],
        ),
        tagged: people.tagged,
        invited: people.invited,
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
      {extras.length > 0 && (
        <View style={styles.field}>
          <Segmented
            label="How to review these drinks"
            options={REVIEW_MODES}
            value={perDrink ? 'each' : 'all'}
            onChange={(v) => v && setPerDrink(v === 'each')}
          />
          <ThemedText type="small">
            {perDrink ? 'Swipe through your drinks to rate each one.' : 'One rating and review below covers every drink.'}
          </ThemedText>
        </View>
      )}

      {eachRated ? (
        <View style={styles.field}>
          <ScrollView
            ref={carousel}
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={cardWidth + CARD_GAP}
            decelerationRate="fast"
            keyboardShouldPersistTaps="handled"
            scrollEventThrottle={32}
            onScroll={(e) => {
              const p = Math.round(e.nativeEvent.contentOffset.x / (cardWidth + CARD_GAP));
              if (p !== page) setPage(p);
            }}
            onContentSizeChange={() => {
              if (!showNewDrink.current) return;
              showNewDrink.current = false;
              carousel.current?.scrollToEnd();
            }}
            style={{ marginHorizontal: -SCREEN_PADDING }}
            contentContainerStyle={[styles.carousel, { paddingHorizontal: SCREEN_PADDING }]}>
            {[{ key: -1, ...first }, ...extras].map((d, i, all) => (
              <DrinkCard
                key={d.key}
                title={`Drink ${i + 1} of ${all.length}`}
                drink={d}
                onChange={i === 0 ? setFirst : (p) => updateExtra(d.key, p)}
                menu={menu}
                onRemove={i === 0 ? undefined : () => setExtras((xs) => xs.filter((y) => y.key !== d.key))}
                width={cardWidth}
              />
            ))}
          </ScrollView>
          <View style={styles.dots} importantForAccessibility="no-hide-descendants">
            {[first, ...extras].map((_, i) => (
              <View
                key={i}
                style={[styles.dot, { backgroundColor: theme.text, opacity: i === Math.min(page, extras.length) ? 0.7 : 0.15 }]}
              />
            ))}
          </View>
        </View>
      ) : (
        <>
          <View style={styles.field}>
            <FieldLabel>Drink</FieldLabel>
            <DrinkNameField
              style={input}
              value={drinkName}
              onChange={setDrinkName}
              onPick={(n) => setFirst({ name: n, type: guessType(n) ?? drinkType })}
              menu={menu}
              placeholder="e.g. Iced strawberry matcha"
              label="Drink name"
            />
          </View>

          <ChipRow label="Type" options={DRINK_TYPES} value={drinkType} onChange={setDrinkType} />

          {/* More drinks under one shared review: just a name and type each. */}
          {extras.map((x, i) => (
            <View key={x.key} style={[card, styles.drinkCard]}>
              <View style={styles.drinkHead}>
                <ThemedText style={styles.subheading}>Drink {i + 2}</ThemedText>
                <Pressable
                  onPress={() => setExtras((xs) => xs.filter((y) => y.key !== x.key))}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove drink ${i + 2}`}
                  hitSlop={10}>
                  <ThemedText style={{ color: theme.error }}>Remove</ThemedText>
                </Pressable>
              </View>
              <DrinkNameField
                style={[styles.input, { backgroundColor: theme.text + '0D', color: theme.text }]}
                value={x.name}
                onChange={(t) => updateExtra(x.key, { name: t })}
                onPick={(n) => updateExtra(x.key, { name: n, type: guessType(n) ?? x.type })}
                menu={menu}
                placeholder="e.g. Ube latte"
                label={`Drink ${i + 2} name`}
              />
              <ChipRow label="Type" options={DRINK_TYPES} value={x.type} onChange={(t) => updateExtra(x.key, { type: t })} />
            </View>
          ))}
        </>
      )}
      {extras.length < MAX_EXTRA_DRINKS && (
        <Pressable onPress={addDrink} accessibilityRole="button" style={[styles.addDrink, { borderColor: theme.text + '33' }]}>
          <ThemedText style={{ fontWeight: '600' }}>+ Add another drink</ThemedText>
        </Pressable>
      )}

      <View style={styles.field}>
        <ThemedText style={styles.heading}>{eachRated ? 'The spot' : 'Rating'}</ThemedText>
        <View style={card}>
          {!eachRated && (
            <>
              <StarRating label="Taste" value={taste} onChange={setTaste} />
              <View style={line} />
              <StarRating label="Value for money" value={value} onChange={setValue} />
              <View style={line} />
            </>
          )}
          <StarRating label="Ambiance · optional" value={ambiance} onChange={setAmbiance} />
        </View>
      </View>

      {!eachRated && <TagPicker label="Flavor" options={FLAVORS} value={flavors} onChange={setFlavors} max={MAX_FLAVORS} />}

      {!eachRated && (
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
      )}

      <PhotoPicker photos={photos} onChange={setPhotos} />

      <View style={styles.field}>
        <ThemedText style={styles.heading}>With friends</ThemedText>
        <FriendsPicker tagged={people.tagged} invited={people.invited} onChange={setPeople} />
        <ThemedText type="small">
          Tagged friends are named on your sip. A cross-post also shows on their profile once they accept.
        </ThemedText>
      </View>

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
          {!eachRated && (
            <>
              <View style={line} />
              <View style={[styles.row, styles.field]}>
                <ThemedText>Iced or hot · optional</ThemedText>
                <Segmented
                  label="Iced or hot"
                  options={SERVED}
                  value={served}
                  onChange={setServed}
                  optional
                  style={{ backgroundColor: theme.text + '0D' }}
                />
              </View>
              <View style={line} />
              <View style={[styles.row, styles.field]}>
                <ThemedText>Sweetness · optional</ThemedText>
                <Segmented
                  label="Sweetness"
                  options={SWEETNESS}
                  value={sweetness}
                  onChange={setSweetness}
                  optional
                  style={{ backgroundColor: theme.text + '0D' }}
                />
              </View>
              <View style={line} />
              <View style={styles.row}>
                <ChipRow label="Milk · optional" options={MILKS} value={milk} onChange={setMilk} optional />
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
              {!priceOk(priceValue) && (
                <ThemedText type="small" style={{ color: theme.error, opacity: 1, paddingBottom: 10 }}>
                  Enter a price like 185 or 185.50.
                </ThemedText>
              )}
            </>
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

      {/* "Ready to post" (design p.38): a last look at what goes out, once everything needed is filled in. */}
      {canSubmit && (
        <View style={[styles.ready, { backgroundColor: theme.paper }]} accessible accessibilityLabel="Ready to post">
          <View style={[styles.readyIcon, { backgroundColor: theme.primary }]}>
            <SymbolView name={{ ios: 'checkmark', android: 'check' }} size={14} weight="bold" tintColor={theme.onPrimary} />
          </View>
          <View style={styles.flex}>
            <ThemedText style={{ fontWeight: '700' }}>Ready to post</ThemedText>
            <ThemedText type="small">
              {[
                drinkName.trim() + (extras.length ? ` +${extras.length}` : ''),
                `★ ${taste}`,
                photos.length > 0 && `${photos.length} ${photos.length === 1 ? 'photo' : 'photos'}`,
                VISIBILITY.find((o) => o.value === visibility)?.label,
              ]
                .filter(Boolean)
                .join(' · ')}
            </ThemedText>
          </View>
        </View>
      )}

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

/** One drink in the Review each carousel: what it was, how it was, and how it was ordered. */
/** Best-guess type from a menu name, so picking "Hojicha Latte" also picks Hojicha. */
export function guessType(name: string): DrinkType | null {
  const n = name.toLowerCase();
  // Most specific first: "Hojicha Frappe" is a frappe, "Matcha Horchata" a horchata, "Dirty Matcha" still matcha.
  if (/horchata|oatchata/.test(n)) return 'horchata';
  if (/frapp|ice blended|frozen|slush/.test(n)) return 'frappe';
  if (/hojicha|houjicha/.test(n)) return 'hojicha';
  if (/matcha/.test(n)) return 'matcha';
  if (/\bube\b/.test(n)) return 'ube';
  if (/milk ?tea|thai tea/.test(n)) return 'milk_tea';
  if (/cold ?brew|nitro/.test(n)) return 'cold_brew';
  if (/\btea\b/.test(n) && /strawberr|mango|peach|lychee|berr|lemon|yuzu|orange|apple|grape|passion|guava|pineapple/.test(n))
    return 'fruit_tea';
  if (/\btea\b|chai|earl grey|oolong|sencha|genmai/.test(n)) return 'tea';
  if (/choco|cocoa|tablea|cacao|sikwate|milo/.test(n)) return 'chocolate';
  if (/espresso|americano|cappuccino|cortado|flat white|mocha|macchiato|latte|brew|coffee|piccolo|long black|affogato|kape/.test(n))
    return 'coffee';
  if (/soda|spritz|sparkl|fizz|tonic|\bade\b|lemonade/.test(n)) return 'soda';
  return null;
}

/**
 * A drink name you can type or pick: while focused, the spot's drinks show underneath,
 * narrowed by every word typed. Anything not on the list is kept as typed.
 */
function DrinkNameField({
  value,
  onChange,
  onPick,
  menu,
  placeholder,
  label,
  style,
}: {
  value: string;
  onChange: (name: string) => void;
  onPick: (name: string) => void;
  menu: string[];
  placeholder: string;
  label: string;
  style: StyleProp<TextStyle>;
}) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const words = value.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = menu.filter((m) => {
    const n = m.toLowerCase();
    return n !== value.trim().toLowerCase() && words.every((w) => n.includes(w));
  });
  const show = open && matches.length > 0;

  return (
    <View>
      <TextInput
        style={[style, show && styles.inputOpen]}
        value={value}
        onChangeText={onChange}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        placeholder={menu.length ? 'Pick from the menu or type a drink' : placeholder}
        placeholderTextColor={theme.text + '66'}
        maxLength={80}
        returnKeyType="done"
        accessibilityLabel={label}
        accessibilityHint={menu.length ? 'Shows drinks on this spot’s menu as you type' : undefined}
      />
      {show && (
        <View style={[styles.suggest, { backgroundColor: theme.paper, borderColor: theme.text + '1F' }]}>
          <ThemedText type="small" style={styles.suggestHead}>
            {words.length ? 'On the menu' : `On the menu · ${matches.length}`}
          </ThemedText>
          <ScrollView style={styles.suggestList} nestedScrollEnabled keyboardShouldPersistTaps="handled">
            {matches.map((m) => (
              <Pressable
                key={m}
                onPress={() => {
                  onPick(m);
                  Keyboard.dismiss();
                }}
                accessibilityRole="button"
                accessibilityLabel={`Pick ${m}`}
                style={styles.suggestRow}>
                <ThemedText numberOfLines={1}>{m}</ThemedText>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

function DrinkCard({
  title,
  drink,
  onChange,
  onRemove,
  width,
  menu,
}: {
  title: string;
  drink: DrinkFields;
  onChange: (patch: Partial<DrinkFields>) => void;
  onRemove?: () => void;
  width: number;
  menu: string[];
}) {
  const theme = useTheme();
  const fill = { backgroundColor: theme.text + '0D' };
  const line = { height: StyleSheet.hairlineWidth, backgroundColor: theme.text + '22' };
  const name = drink.name.trim();

  return (
    <View style={[styles.card, styles.drinkCard, { backgroundColor: theme.paper, width }]}>
      <View style={styles.drinkHead}>
        <ThemedText style={styles.subheading}>{title}</ThemedText>
        {onRemove && (
          <Pressable onPress={onRemove} accessibilityRole="button" accessibilityLabel={`Remove ${name || title}`} hitSlop={10}>
            <ThemedText style={{ color: theme.error }}>Remove</ThemedText>
          </Pressable>
        )}
      </View>
      <DrinkNameField
        style={[styles.input, fill, { color: theme.text }]}
        value={drink.name}
        onChange={(t) => onChange({ name: t })}
        onPick={(n) => onChange({ name: n, type: guessType(n) ?? drink.type })}
        menu={menu}
        placeholder="e.g. Iced strawberry matcha"
        label={`${title} name`}
      />
      <ChipRow label="Type" options={DRINK_TYPES} value={drink.type} onChange={(t) => onChange({ type: t })} />
      <View style={line} />
      <StarRating label="Taste" value={drink.taste} onChange={(v) => onChange({ taste: v })} />
      <View style={line} />
      <StarRating label="Value for money" value={drink.value} onChange={(v) => onChange({ value: v })} />
      <TextInput
        style={[styles.input, styles.shortNotes, fill, { color: theme.text }]}
        value={drink.notes}
        onChangeText={(t) => onChange({ notes: t })}
        placeholder={`How was the ${name || 'drink'}?`}
        placeholderTextColor={theme.text + '66'}
        multiline
        maxLength={MAX_NOTES}
        accessibilityLabel={`${title} review`}
      />
      <TagPicker label="Flavor" options={FLAVORS} value={drink.flavors} onChange={(f) => onChange({ flavors: f })} max={MAX_FLAVORS} />
      <View style={line} />
      <View style={styles.field}>
        <ThemedText>Iced or hot · optional</ThemedText>
        <Segmented
          label="Iced or hot"
          options={SERVED}
          value={drink.served}
          onChange={(v) => onChange({ served: v })}
          optional
          style={fill}
        />
      </View>
      <View style={styles.field}>
        <ThemedText>Sweetness · optional</ThemedText>
        <Segmented
          label="Sweetness"
          options={SWEETNESS}
          value={drink.sweetness}
          onChange={(v) => onChange({ sweetness: v })}
          optional
          style={fill}
        />
      </View>
      <ChipRow label="Milk · optional" options={MILKS} value={drink.milk} onChange={(v) => onChange({ milk: v })} optional />
      <View style={line} />
      <View style={styles.priceRow}>
        <ThemedText style={styles.flex}>Price · optional</ThemedText>
        <ThemedText style={{ opacity: 0.6 }}>₱</ThemedText>
        <TextInput
          style={[styles.priceInput, { color: theme.text }]}
          value={drink.price}
          onChangeText={(t) => onChange({ price: t.replace(/[^0-9.,]/g, '') })}
          placeholder="185"
          placeholderTextColor={theme.text + '66'}
          keyboardType="decimal-pad"
          accessibilityLabel={`${title} price in pesos`}
        />
      </View>
      {!priceOk(parsePrice(drink.price)) && (
        <ThemedText type="small" style={{ color: theme.error, opacity: 1 }}>
          Enter a price like 185 or 185.50.
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  ready: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20 },
  readyIcon: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  field: { gap: 8 },
  heading: { fontFamily: fonts.serif, fontSize: 20, lineHeight: 26, fontWeight: '700' },
  input: { fontFamily: fonts.sans, fontSize: 17, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14 },
  inputOpen: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  suggest: {
    borderWidth: StyleSheet.hairlineWidth,
    borderTopWidth: 0,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
    overflow: 'hidden',
  },
  suggestHead: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 4 },
  suggestList: { maxHeight: 240 },
  suggestRow: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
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
  drinkCard: { gap: 10, paddingVertical: 14 },
  drinkHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  subheading: { fontFamily: fonts.serif, fontSize: 18, lineHeight: 24, fontWeight: '700' },
  shortNotes: { minHeight: 70, textAlignVertical: 'top' },
  carousel: { gap: CARD_GAP, alignItems: 'flex-start' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  addDrink: { minHeight: 48, borderRadius: 24, borderWidth: 1, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
});
