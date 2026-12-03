import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, TextInput, View } from 'react-native';

import { GoogleAttribution } from '@/components/google-attribution';
import { Pressable } from '@/components/pressable';
import { ThemedText } from '@/components/themed-text';
import { newSessionToken, placeRowFor, searchGoogle, searchOsm, type GooglePlace, type OsmPlace } from '@/lib/places';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

/** name/area are for showing only; for Google spots they were fetched live and must not be saved. */
export type Place = { id: string; name: string; area: string | null; fromGoogle: boolean };

type BevvyPlace = { id: string; name: string; area: string | null; osm_id: string | null };

// Treat % and _ in what people type as plain characters, not search wildcards.
export const escapeLike = (s: string) => s.replace(/[%_\\]/g, '\\$&');

// shortcut: Google results are for testing with the free Maps Demo Key, which forbids production use;
// set EXPO_PUBLIC_GOOGLE_SEARCH to anything but "on" (or remove it) before launch.
const GOOGLE = process.env.EXPO_PUBLIC_GOOGLE_SEARCH === 'on';

export function SpotPicker({ onPick }: { onPick: (place: Place) => void }) {
  const theme = useTheme();
  const [near, setNear] = useState<{ lat: number; lng: number } | null>(null);
  const [query, setQuery] = useState('');
  const [osm, setOsm] = useState<OsmPlace[]>([]);
  const [bevvy, setBevvy] = useState<BevvyPlace[]>([]);
  const [google, setGoogle] = useState<GooglePlace[]>([]);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [sessionToken] = useState(newSessionToken);
  const [area, setArea] = useState<string | null>(null); // null = not adding a spot by hand
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const q = query.trim();

  // Location only ranks nearby cafes first; if it's denied, search still works worldwide.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) return;
      const pos =
        (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      if (!cancelled) setNear({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (q.length < 2) return;
    let cancelled = false;
    // Wait for a pause in typing: the free OpenStreetMap server asks for light use.
    const timer = setTimeout(async () => {
      const [o, b, g] = await Promise.allSettled([
        q.length >= 3 ? searchOsm(q, near) : Promise.resolve([]),
        supabase
          .from('places')
          .select('id, name, area, osm_id')
          .is('google_place_id', null)
          .eq('kind', 'venue')
          .ilike('name', `%${escapeLike(q)}%`)
          .order('name')
          .limit(10),
        GOOGLE && q.length >= 3 ? searchGoogle(q, sessionToken) : Promise.resolve([]),
      ]);
      if (cancelled) return;
      setOsm(o.status === 'fulfilled' ? o.value : []);
      setBevvy(b.status === 'fulfilled' ? (b.value.data ?? []) : []);
      setGoogle(g.status === 'fulfilled' ? g.value : []);
      setGoogleError(g.status === 'rejected' ? `Google search failed: ${g.reason instanceof Error ? g.reason.message : g.reason}` : null);
      setError(o.status === 'rejected' ? 'Map search is unavailable right now. You can still add the spot by hand.' : null);
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [q, near, sessionToken]);

  async function pickOsm(p: OsmPlace) {
    setBusy(true);
    setError(null);
    try {
      const id = await placeRowFor({ osm_id: p.osmId }, { name: p.name, area: p.area, lat: p.lat, lng: p.lng });
      onPick({ id, name: p.name, area: p.area, fromGoogle: false });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not pick that spot.');
      setBusy(false);
    }
  }

  // Only the Google place ID is saved; the name and area shown here are never stored (Google's terms).
  async function pickGoogle(p: GooglePlace) {
    setBusy(true);
    setError(null);
    try {
      const id = await placeRowFor({ google_place_id: p.placeId });
      onPick({ id, name: p.name, area: p.area, fromGoogle: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not pick that spot.');
      setBusy(false);
    }
  }

  async function addSpot() {
    if (area === null) return; // real check, not `area!` (see log.tsx)
    setBusy(true);
    setError(null);
    const { data, error } = await supabase
      .from('places')
      .insert({ kind: 'venue', name: q, area: area.trim() })
      .select('id, name, area')
      .single();
    setBusy(false);
    if (error) {
      setError(error.code === '23505' ? 'That spot is already on Bevvy. Pick it from the list above.' : error.message);
    } else {
      onPick({ ...data, fromGoogle: false });
    }
  }

  const input = [styles.input, { backgroundColor: theme.paper, color: theme.text }];
  const showBevvy = q.length < 2 ? [] : bevvy;
  const onBevvy = new Set(showBevvy.map((p) => p.osm_id));
  const showOsm = q.length < 3 ? [] : osm.filter((p) => !onBevvy.has(p.osmId));

  return (
    <View style={styles.gap}>
      <TextInput
        style={input}
        value={query}
        onChangeText={(t) => {
          setQuery(t);
          setArea(null);
        }}
        placeholder="Search cafes"
        placeholderTextColor={theme.text + '66'}
        autoCorrect={false}
        editable={!busy}
        accessibilityLabel="Search cafes"
      />

      {busy && <ActivityIndicator color={theme.text} />}

      {/* Google first while testing it (see GOOGLE above). */}
      {GOOGLE && q.length >= 3 && google.length > 0 && (
        <View style={[styles.group, { backgroundColor: theme.card }]}>
          {google.map((p) => (
            <Pressable key={p.placeId} onPress={() => pickGoogle(p)} disabled={busy} accessibilityRole="button" style={styles.row}>
              <ThemedText>{p.name}</ThemedText>
              {p.area && <ThemedText type="small">{p.area}</ThemedText>}
            </Pressable>
          ))}
          <View style={styles.googleMark}>
            <GoogleAttribution />
          </View>
        </View>
      )}
      {GOOGLE && googleError && q.length >= 3 && (
        <ThemedText type="small" style={{ color: theme.error, opacity: 1 }}>
          {googleError}
        </ThemedText>
      )}

      {showBevvy.map((p) => (
        <Pressable
          key={p.id}
          onPress={() => onPick({ id: p.id, name: p.name, area: p.area, fromGoogle: false })}
          disabled={busy}
          accessibilityRole="button"
          style={[styles.row, styles.rounded, { backgroundColor: theme.card }]}>
          <ThemedText>{p.name}</ThemedText>
          {p.area && <ThemedText type="small">{p.area}</ThemedText>}
        </Pressable>
      ))}

      {showOsm.length > 0 && (
        <View style={[styles.group, { backgroundColor: theme.card }]}>
          {showOsm.map((p) => (
            <Pressable key={p.osmId} onPress={() => pickOsm(p)} disabled={busy} accessibilityRole="button" style={styles.row}>
              <ThemedText>{p.name}</ThemedText>
              {p.area && <ThemedText type="small">{p.area}</ThemedText>}
            </Pressable>
          ))}
          {/* Required by OpenStreetMap's license (ODbL). */}
          <ThemedText type="small" style={styles.attribution}>
            © OpenStreetMap contributors
          </ThemedText>
        </View>
      )}

      {q.length >= 2 &&
        (area === null ? (
          <Pressable onPress={() => setArea('')} accessibilityRole="button" style={styles.row}>
            <ThemedText type="small">Not listed? Add &quot;{q}&quot; by hand</ThemedText>
          </Pressable>
        ) : (
          <View style={styles.gap}>
            <ThemedText type="small">Where is {q}? A city or neighborhood helps people find the right branch.</ThemedText>
            <TextInput
              style={input}
              value={area}
              onChangeText={setArea}
              placeholder="e.g. Poblacion, Makati"
              placeholderTextColor={theme.text + '66'}
              autoFocus
              accessibilityLabel="Area"
            />
            <Pressable
              onPress={addSpot}
              disabled={busy || !area.trim()}
              accessibilityRole="button"
              accessibilityState={{ disabled: busy || !area.trim(), busy }}
              style={[styles.button, { backgroundColor: theme.primary, opacity: busy || !area.trim() ? 0.5 : 1 }]}>
              <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>Add spot</ThemedText>
            </Pressable>
          </View>
        ))}

      {error && (
        <ThemedText type="small" style={{ color: theme.error, opacity: 1 }} accessibilityRole="alert">
          {error}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 10 },
  input: { fontFamily: fonts.sans, fontSize: 17, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14 },
  group: { borderRadius: 12, overflow: 'hidden' },
  row: { padding: 14 },
  rounded: { borderRadius: 12 },
  googleMark: { paddingHorizontal: 14, paddingBottom: 4, alignItems: 'flex-end' },
  attribution: { paddingHorizontal: 14, paddingBottom: 8, textAlign: 'right', fontSize: 12 },
  button: { minHeight: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
});
