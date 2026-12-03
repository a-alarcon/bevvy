import * as Location from 'expo-location';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { FollowButton } from '@/components/follow-button';
import { Pressable } from '@/components/pressable';
import { drinkColor, tileFill } from '@/components/sip-card';
import { DRINK_TYPES } from '@/components/sip-form';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { refreshProfile, useProfile } from '@/hooks/use-profile';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

const LOVES = DRINK_TYPES.filter((d) => d.value !== 'tea');
const GO_TO = [
  'Dirty matcha',
  'Ube latte',
  'Spanish latte',
  'Strawberry matcha',
  'Matcha tonic',
  'Cold brew',
  'Taro milk tea',
  'Peach fruit tea',
];
const SWEET = [0, 25, 50, 75, 100];
// Here Hojicha and Coffee trade colors, as in the design (p.7).
const TILE_SWAP: Record<string, string> = { hojicha: 'coffee', coffee: 'hojicha' };
type Person = { id: string; username: string | null; display_name: string | null; bio: string | null };

/** After setting up a profile (design p.7–10): what you love, location, a few people to follow, then your passport. */
// shortcut: suggested people are just the newest profiles, and cafes can't be followed; rank by followers once there are many users.
export default function OnboardingScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { userId, profile } = useProfile();
  const [step, setStep] = useState(0);
  const [loves, setLoves] = useState<string[]>([]);
  const [goTo, setGoTo] = useState<string[]>([]);
  const [sweet, setSweet] = useState(50);
  const [city, setCity] = useState<string | null>(null); // null = not choosing a city
  const [people, setPeople] = useState<Person[]>([]);
  const [following, setFollowing] = useState<Set<string>>(new Set());
  const [number, setNumber] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!userId) return;
    supabase
      .from('profiles')
      .select('id, username, display_name, bio')
      .neq('id', userId)
      .not('username', 'is', null)
      .order('created_at', { ascending: false })
      .limit(8)
      .then(({ data }) => setPeople(data ?? []));
    // Your member number: how many people joined before you, plus you.
    supabase
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .lte('created_at', (profile as { created_at?: string } | null)?.created_at ?? new Date().toISOString())
      .then(({ count }) => setNumber(count));
  }, [userId, profile]);

  const toggle = (list: string[], set: (l: string[]) => void, v: string) =>
    set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  async function saveTaste() {
    if (!userId) return;
    setBusy(true);
    const { error } = await supabase.from('profiles').update({ loves, go_to_drinks: goTo, sweetness: sweet }).eq('id', userId);
    setBusy(false);
    if (error) return Alert.alert('Could not save', error.message);
    setStep(1);
  }

  async function allowLocation() {
    await Location.requestForegroundPermissionsAsync(); // either answer moves on; Explore asks again if needed
    setStep(2);
  }

  async function saveCity() {
    if (!userId || !city?.trim()) return;
    setBusy(true);
    const { error } = await supabase.from('profiles').update({ home_city: city.trim() }).eq('id', userId);
    setBusy(false);
    if (error) return Alert.alert('Could not save', error.message);
    setStep(2);
  }

  async function finish() {
    if (!userId) return;
    setBusy(true);
    const { error } = await supabase.from('profiles').update({ onboarded: true }).eq('id', userId);
    if (error) {
      setBusy(false);
      return Alert.alert('Could not save', error.message);
    }
    await refreshProfile(); // the root layout then swaps this screen for the tabs
  }

  const button = (label: string, onPress: () => void, disabled = false) => (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || busy, busy }}
      style={[styles.button, { backgroundColor: theme.primary, opacity: disabled ? 0.5 : 1 }]}>
      {busy ? (
        <ActivityIndicator color={theme.onPrimary} />
      ) : (
        <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>{label}</ThemedText>
      )}
    </Pressable>
  );
  const link = (label: string, onPress: () => void) => (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.link}>
      <ThemedText type="small">{label}</ThemedText>
    </Pressable>
  );
  const caps = (text: string) => (
    <ThemedText type="small" style={styles.caps}>
      {text}
    </ThemedText>
  );

  // Top bar: back, progress through the three questions, Skip.
  const top =
    step < 3 ? (
      <View style={styles.top}>
        <Pressable
          onPress={() => setStep((s) => s - 1)}
          disabled={step === 0}
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={8}
          style={[styles.circle, { backgroundColor: theme.card, opacity: step === 0 ? 0 : 1 }]}>
          <ThemedText style={styles.chevron}>‹</ThemedText>
        </Pressable>
        <View style={styles.progress} accessibilityLabel={`Step ${step + 1} of 3`}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[styles.bar, { backgroundColor: i <= step ? theme.primary : theme.text + '22' }]} />
          ))}
        </View>
        <Pressable onPress={() => setStep((s) => s + 1)} accessibilityRole="button" hitSlop={8}>
          <ThemedText type="small">Skip</ThemedText>
        </Pressable>
      </View>
    ) : null;

  let body: React.ReactNode;
  if (step === 0) {
    body = (
      <>
        <ThemedText style={styles.title}>What do you love?</ThemedText>
        <ThemedText type="small">Pick a few. We will tune your feed and taste profile.</ThemedText>
        <View style={styles.tiles}>
          {LOVES.map((d) => {
            const on = loves.includes(d.value);
            return (
              <Pressable
                key={d.value}
                onPress={() => toggle(loves, setLoves, d.value)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                style={[
                  styles.tile,
                  { ...tileFill(drinkColor(theme, TILE_SWAP[d.value] ?? d.value)), borderColor: on ? theme.primary : 'transparent' },
                ]}>
                {on && (
                  <View style={[styles.check, { backgroundColor: theme.paper }]}>
                    <ThemedText style={{ fontSize: 13, fontWeight: '700' }}>✓</ThemedText>
                  </View>
                )}
                <ThemedText style={[styles.tileText, { color: theme.onDrink }]}>{d.label}</ThemedText>
              </Pressable>
            );
          })}
        </View>
        {caps('GO-TO DRINKS')}
        <View style={styles.chips}>
          {GO_TO.map((g) => {
            const on = goTo.includes(g);
            return (
              <Pressable
                key={g}
                onPress={() => toggle(goTo, setGoTo, g)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                style={[styles.chip, { backgroundColor: on ? theme.primary : theme.card }]}>
                <ThemedText type="small" style={{ opacity: 1, color: on ? theme.onPrimary : theme.text }}>
                  {g}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
        {caps('HOW SWEET?')}
        <View
          style={styles.sweet}
          accessibilityRole="adjustable"
          accessibilityLabel="How sweet"
          accessibilityValue={{ min: 0, max: 100, now: sweet }}>
          <View
            style={[styles.track, { experimental_backgroundImage: `linear-gradient(to right, ${theme.drink.milkTea}, ${theme.pink})` }]}
          />
          {SWEET.map((v) => (
            <Pressable key={v} onPress={() => setSweet(v)} hitSlop={10} style={styles.stop} accessibilityLabel={`${v}% sweet`}>
              <View
                style={[
                  v === sweet ? styles.knob : styles.dot,
                  { backgroundColor: v === sweet ? theme.paper : theme.paper + 'AA', borderColor: theme.primary },
                ]}
              />
            </Pressable>
          ))}
        </View>
        <View style={styles.ends}>
          <ThemedText type="small">Less sweet</ThemedText>
          <ThemedText type="small">Sweeter</ThemedText>
        </View>
        <View style={styles.flex} />
        {button('Continue', saveTaste, loves.length === 0 && goTo.length === 0)}
      </>
    );
  } else if (step === 1) {
    body = (
      <>
        <View style={styles.flex} />
        <View style={[styles.pin, { backgroundColor: theme.card }]}>
          <SymbolView name={{ ios: 'location.fill', android: 'location_on' }} size={44} tintColor={theme.pink} />
        </View>
        <ThemedText style={[styles.title, styles.center]}>Find cafes near you</ThemedText>
        <ThemedText type="small" style={styles.center}>
          Bevvy uses your location to show nearby cafes and pop-ups. It is only used while the app is open.
        </ThemedText>
        {city !== null && (
          <TextInput
            style={[styles.input, { backgroundColor: theme.paper, color: theme.text, borderColor: theme.text + '33' }]}
            value={city}
            onChangeText={setCity}
            placeholder="e.g. Makati"
            placeholderTextColor={theme.text + '66'}
            maxLength={60}
            autoFocus
            accessibilityLabel="Your city"
          />
        )}
        <View style={styles.flex} />
        {city === null ? (
          <>
            {button('Allow location', allowLocation)}
            {link('Choose a city instead', () => setCity(profile?.home_city ?? ''))}
          </>
        ) : (
          <>
            {button('Save city', saveCity, !city.trim())}
            {link('Use location instead', () => setCity(null))}
          </>
        )}
      </>
    );
  } else if (step === 2) {
    body = (
      <>
        <ThemedText style={styles.title}>Follow a few people</ThemedText>
        <ThemedText type="small">Totally optional. Their sips will show up in your Following feed.</ThemedText>
        <View style={[styles.card, { backgroundColor: theme.card }]}>
          {caps('OPTIONAL')}
          {people.length === 0 && <ThemedText type="small">No one to suggest yet.</ThemedText>}
          {people.map((p) => {
            const name = p.display_name || p.username || 'Someone';
            return (
              <View key={p.id} style={styles.row}>
                <Avatar name={name} size={40} />
                <View style={styles.flex}>
                  <ThemedText style={{ fontWeight: '600' }} numberOfLines={1}>
                    {name}
                  </ThemedText>
                  <ThemedText type="small" numberOfLines={1}>
                    @{p.username}
                    {p.bio ? ` · ${p.bio}` : ''}
                  </ThemedText>
                </View>
                <FollowButton
                  targetId={p.id}
                  following={following.has(p.id)}
                  onChange={(f) =>
                    setFollowing((prev) => {
                      const next = new Set(prev);
                      if (f) next.add(p.id);
                      else next.delete(p.id);
                      return next;
                    })
                  }
                />
              </View>
            );
          })}
        </View>
        <View style={styles.flex} />
        {button('Continue', () => setStep(3))}
        {link('Skip for now', () => setStep(3))}
      </>
    );
  } else {
    const name = profile?.display_name || profile?.username || '';
    body = (
      <>
        <View style={styles.flex} />
        <ThemedText style={[styles.title, styles.center]}>Your passport is ready</ThemedText>
        <ThemedText type="small" style={styles.center}>
          Visit a cafe to get your first stamp.
        </ThemedText>
        <View style={[styles.cover, { backgroundColor: '#4A1E18' }]}>
          <ThemedText style={[styles.coverCaps, { color: theme.pink }]}>PASSPORT</ThemedText>
          <ThemedText style={[styles.logo, { color: theme.pink }]}>bevvy</ThemedText>
          <View style={[styles.seal, { borderColor: theme.pink }]}>
            <View style={[styles.sealInner, { borderColor: theme.pink }]}>
              <SymbolView name={{ ios: 'cup.and.saucer', android: 'local_cafe' }} size={30} tintColor={theme.pink} />
            </View>
          </View>
          <ThemedText style={[styles.coverCaps, { color: theme.pink }]}>{name.toUpperCase()}</ThemedText>
          <ThemedText style={[styles.coverSmall, { color: theme.pink }]}>
            {number ? `N° ${String(number).padStart(6, '0')} · ` : ''}0 STAMPS
          </ThemedText>
        </View>
        {button('Start sipping', finish)}
        <View style={styles.flex} />
      </>
    );
  }

  return (
    <ThemedView style={styles.flex}>
      <ScrollView
        contentContainerStyle={[styles.container, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}
        keyboardShouldPersistTaps="handled">
        {top}
        {body}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  container: { flexGrow: 1, gap: 12, padding: 20 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 8 },
  circle: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  chevron: { fontSize: 26, lineHeight: 28 },
  progress: { flex: 1, flexDirection: 'row', gap: 6 },
  bar: { flex: 1, height: 3, borderRadius: 2 },
  title: { fontFamily: fonts.serif, fontSize: 32, lineHeight: 38, fontWeight: '700' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  tile: { width: '48.5%', height: 76, borderRadius: 16, borderWidth: 2, padding: 12, justifyContent: 'flex-end' },
  tileText: { fontFamily: fonts.serif, fontSize: 20, lineHeight: 24, fontWeight: '700' },
  check: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  caps: { fontWeight: '700', letterSpacing: 0.8, marginTop: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16 },
  sweet: { height: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  track: { position: 'absolute', left: 0, right: 0, height: 6, borderRadius: 3 },
  stop: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 0 },
  knob: { width: 26, height: 26, borderRadius: 13, borderWidth: 2 },
  ends: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -6 },
  button: { minHeight: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  link: { alignSelf: 'center', padding: 8 },
  pin: { alignSelf: 'center', width: 110, height: 110, borderRadius: 55, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  input: { fontFamily: fonts.sans, fontSize: 17, borderWidth: 1, borderRadius: 12, padding: 14, marginTop: 8 },
  card: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  cover: {
    alignItems: 'center',
    gap: 14,
    borderRadius: 18,
    paddingVertical: 28,
    marginVertical: 16,
    marginHorizontal: 12,
    boxShadow: '0 12px 30px rgba(58, 22, 18, 0.35)',
  },
  coverCaps: { fontSize: 12, fontWeight: '700', letterSpacing: 2.5 },
  coverSmall: { fontSize: 10, letterSpacing: 1.5, opacity: 0.8 },
  logo: { fontFamily: fonts.serif, fontSize: 52, lineHeight: 60, fontWeight: '700' },
  seal: { width: 96, height: 96, borderRadius: 48, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  sealInner: { width: 80, height: 80, borderRadius: 40, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
