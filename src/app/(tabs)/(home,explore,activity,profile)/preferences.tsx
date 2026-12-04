import { useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable } from '@/components/pressable';
import { BackHeader } from '@/components/back-header';
import { showSheet } from '@/components/dialogs';
import { SettingsGroup, SettingsRow } from '@/components/settings-rows';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { refreshProfile, useProfile } from '@/hooks/use-profile';
import { savedAppearance, setAppearance, type AppearanceChoice } from '@/lib/appearance';
import { MANILA_CITIES } from '@/lib/location';
import {
  directionsApp,
  distanceUnit,
  hapticsOn,
  setDirectionsApp,
  setDistanceUnit,
  setHapticsOn,
  type DirectionsApp,
  type DistanceUnit,
} from '@/lib/preferences';
import { supabase } from '@/lib/supabase';
import { dark, light, useTheme, type Theme } from '@/theme';

const OPTIONS: { value: AppearanceChoice; label: string }[] = [
  { value: 'auto', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

// A tiny picture of a screen in the given colors.
function Preview({ t }: { t: Theme }) {
  return (
    <View style={[styles.preview, { backgroundColor: t.bg }]}>
      <View style={[styles.bar, { backgroundColor: t.text, width: '60%' }]} />
      <View style={[styles.bar, { backgroundColor: t.text, opacity: 0.4, width: '80%' }]} />
      <View style={[styles.chip, { backgroundColor: t.pink }]} />
    </View>
  );
}

const UNITS: { value: DistanceUnit; label: string }[] = [
  { value: 'km', label: 'Kilometers' },
  { value: 'mi', label: 'Miles' },
];
// Apple Maps only exists on iPhone.
const APPS: { value: DirectionsApp; label: string }[] = [
  ...(Platform.OS === 'ios' ? [{ value: 'apple' as const, label: 'Apple Maps' }] : []),
  { value: 'google', label: 'Google Maps' },
  { value: 'waze', label: 'Waze' },
];

// shortcut: no Language row (the app is English only).
export default function PreferencesScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [choice, setChoice] = useState(savedAppearance);
  const [unit, setUnit] = useState(distanceUnit);
  const [app, setApp] = useState(directionsApp);
  const [haptics, setHaptics] = useState(hapticsOn);
  const { userId, profile } = useProfile();

  // A ✓ marks the current choice, like Default sip visibility in Account settings.
  const pick = <T extends string>(title: string, options: { value: T; label: string }[], current: T, onPick: (v: T) => void) =>
    showSheet(
      options.map((o) => ({ label: o.value === current ? `✓ ${o.label}` : o.label, onPress: () => onPick(o.value) })),
      title,
    );

  // Same home city Explore opens on when location is off (and that Edit profile shows).
  async function saveCity(name: string | null) {
    if (!userId) return;
    const { error } = await supabase.from('profiles').update({ home_city: name }).eq('id', userId);
    if (error) return Alert.alert('Could not save', error.message);
    refreshProfile();
  }
  const cityOptions = [{ value: '', label: 'None · use my location' }, ...MANILA_CITIES.map((c) => ({ value: c.name, label: c.name }))];

  return (
    <ThemedView style={styles.flex}>
      <BackHeader title="Preferences" />
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 40 }]}>
        <ThemedText type="small" style={styles.label}>
          Appearance
        </ThemedText>
        <View style={styles.options} accessibilityRole="radiogroup">
          {OPTIONS.map((o) => {
            const selected = choice === o.value;
            return (
              <Pressable
                key={o.value}
                onPress={() => {
                  setAppearance(o.value);
                  setChoice(o.value);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={o.label}
                style={styles.option}>
                <View style={[styles.frame, { borderColor: selected ? theme.text : 'transparent' }]}>
                  {o.value === 'auto' ? (
                    <View style={styles.split}>
                      <View style={[styles.flex, { backgroundColor: light.bg }]} />
                      <View style={[styles.flex, { backgroundColor: dark.bg }]} />
                    </View>
                  ) : (
                    <Preview t={o.value === 'light' ? light : dark} />
                  )}
                </View>
                <ThemedText type="small" style={{ opacity: 1, fontWeight: selected ? '600' : '400' }}>
                  {o.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>

        <SettingsGroup label="Maps">
          <SettingsRow
            icon={{ ios: 'ruler', android: 'straighten' }}
            label="Distance"
            value={UNITS.find((u) => u.value === unit)?.label}
            onPress={() =>
              pick('Distance', UNITS, unit, (v) => {
                setDistanceUnit(v);
                setUnit(v);
              })
            }
          />
          <SettingsRow
            icon={{ ios: 'building.2', android: 'location_city' }}
            label="Default city"
            sub="Where Explore opens when location is off"
            value={profile?.home_city || 'None'}
            onPress={() => pick('Default city', cityOptions, profile?.home_city ?? '', (v) => saveCity(v || null))}
          />
          <SettingsRow
            icon={{ ios: 'arrow.triangle.turn.up.right.diamond', android: 'directions' }}
            label="Directions app"
            value={APPS.find((a) => a.value === app)?.label}
            onPress={() =>
              pick('Directions app', APPS, app, (v) => {
                setDirectionsApp(v);
                setApp(v);
              })
            }
          />
        </SettingsGroup>

        <SettingsGroup label="Feel">
          <SettingsRow
            icon={{ ios: 'iphone.radiowaves.left.and.right', android: 'vibration' }}
            label="Haptics"
            sub="A light tap when you like, save or post"
            right={
              <Switch
                value={haptics}
                onValueChange={(on) => {
                  setHapticsOn(on);
                  setHaptics(on);
                }}
                trackColor={{ true: theme.drink.matcha }}
                accessibilityLabel="Haptics"
              />
            }
          />
        </SettingsGroup>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 10, padding: 20 },
  label: { textTransform: 'uppercase', letterSpacing: 1, fontSize: 12 },
  options: { flexDirection: 'row', gap: 12 },
  option: { flex: 1, alignItems: 'center', gap: 8 },
  // Big tiles (design p.93): about as tall as they are wide.
  frame: { width: '100%', aspectRatio: 0.95, borderWidth: 2.5, borderRadius: 22, padding: 3 },
  split: { flex: 1, flexDirection: 'row', borderRadius: 18, overflow: 'hidden' },
  preview: { flex: 1, borderRadius: 18, padding: 14, gap: 9, justifyContent: 'center' },
  bar: { height: 9, borderRadius: 5 },
  chip: { width: 44, height: 18, borderRadius: 9, marginTop: 2 },
});
