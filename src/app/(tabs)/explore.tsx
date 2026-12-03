import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { escapeLike } from '@/components/spot-picker';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

type Spot = { id: string; name: string; area: string | null; lat: number | null; lng: number | null };

// Same default center as cafe search in src/lib/places.ts.
const MANILA = { latitude: 14.5995, longitude: 120.9842, latitudeDelta: 0.15, longitudeDelta: 0.15 };
const openCafe = (id: string) => router.push({ pathname: '/cafe/[id]', params: { id } });

// shortcut: no drink filters, nearby sheet, people, lists, events or cities yet (schema has no hours/ratings view).
export default function ExploreScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<'map' | 'search'>('map');
  const [pins, setPins] = useState<Spot[]>([]);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Spot[]>([]);

  const q = query.trim();

  // Only spots with a location (from OpenStreetMap) can be pinned; hand-added ones show up in Search.
  useEffect(() => {
    // shortcut: loads up to 500 spots at once; switch to loading by visible map area when Bevvy has more.
    supabase
      .from('places')
      .select('id, name, area, lat, lng')
      .not('lat', 'is', null)
      .limit(500)
      .then(({ data }) => setPins(data ?? []));
  }, []);

  useEffect(() => {
    if (!q) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const { data } = await supabase
        .from('places')
        .select('id, name, area, lat, lng')
        .eq('kind', 'venue')
        .ilike('name', `%${escapeLike(q)}%`)
        .order('name')
        .limit(30);
      if (!cancelled) setResults(data ?? []);
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [q]);

  const tab = (value: 'map' | 'search', label: string) => (
    <Pressable
      onPress={() => setMode(value)}
      accessibilityRole="tab"
      accessibilityState={{ selected: mode === value }}
      style={[styles.segment, mode === value && { backgroundColor: theme.paper }]}>
      <ThemedText type="small" style={{ opacity: 1, fontWeight: mode === value ? '600' : '400' }}>
        {label}
      </ThemedText>
    </Pressable>
  );

  const toggle = (
    <View style={[styles.toggle, { backgroundColor: theme.card }]} accessibilityRole="tablist">
      {tab('map', 'Map')}
      {tab('search', 'Search')}
    </View>
  );

  if (mode === 'map') {
    return (
      <View style={styles.flex}>
        <MapView style={styles.flex} initialRegion={MANILA} showsUserLocation>
          {pins.map((p) => (
            <Marker
              key={p.id}
              coordinate={{ latitude: p.lat!, longitude: p.lng! }}
              title={p.name}
              description={p.area ?? undefined}
              pinColor={theme.pink}
              onCalloutPress={() => openCafe(p.id)}
            />
          ))}
        </MapView>
        <View style={[styles.floating, { top: insets.top + 8 }]}>{toggle}</View>
        {/* Map tiles are Apple's on iOS and Google's on Android; both draw their own credit. */}
      </View>
    );
  }

  return (
    <ThemedView style={styles.flex}>
      <ScrollView
        contentContainerStyle={[styles.container, { paddingTop: insets.top + 8 }]}
        keyboardShouldPersistTaps="handled">
        {toggle}
        <TextInput
          style={[styles.input, { backgroundColor: theme.paper, color: theme.text, borderColor: theme.text + '33' }]}
          value={query}
          onChangeText={setQuery}
          placeholder="Find a cafe"
          placeholderTextColor={theme.text + '66'}
          autoCorrect={false}
          autoFocus
          accessibilityLabel="Find a cafe"
        />
        {!q && <ThemedText type="small">Search cafes already on Bevvy.</ThemedText>}
        {q && results.length === 0 && <ThemedText type="small">No cafes match &quot;{q}&quot; yet.</ThemedText>}
        {q &&
          results.map((p) => (
            <Pressable
              key={p.id}
              onPress={() => openCafe(p.id)}
              accessibilityRole="button"
              style={[styles.row, { backgroundColor: theme.card }]}>
              <ThemedText style={{ fontWeight: '600' }}>{p.name}</ThemedText>
              {p.area && <ThemedText type="small">{p.area}</ThemedText>}
            </Pressable>
          ))}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 12, padding: 20, paddingBottom: 120 },
  floating: { position: 'absolute', left: 20 },
  toggle: { flexDirection: 'row', alignSelf: 'flex-start', padding: 4, borderRadius: 22 },
  segment: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: 18 },
  input: { fontFamily: fonts.sans, fontSize: 17, borderWidth: 1, borderRadius: 12, padding: 14 },
  row: { gap: 2, padding: 14, borderRadius: 14 },
});
