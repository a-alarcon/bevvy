import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GoogleAttribution } from '@/components/google-attribution';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { googleDetails, type GooglePlace } from '@/lib/places';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme';

type SipRow = {
  id: string;
  drink_name: string;
  taste: number;
  sipped_on: string;
  place_id: string;
  places: { name: string | null; area: string | null; google_place_id: string | null } | null;
};

// shortcut: plain list of your latest 50 sips; real profile, favorites and passport come in build step 5.
export default function ProfileScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [sips, setSips] = useState<SipRow[] | null>(null);
  const [google, setGoogle] = useState<Map<string, GooglePlace>>(new Map());
  const [error, setError] = useState<string | null>(null);

  // Reload every time the tab opens, so a just-posted sip shows up.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        const { data: auth } = await supabase.auth.getSession();
        const { data, error } = await supabase
          .from('sips')
          .select('id, drink_name, taste, sipped_on, place_id, places(name, area, google_place_id)')
          .eq('user_id', auth.session?.user.id ?? '')
          .order('created_at', { ascending: false })
          .limit(50);
        if (cancelled) return;
        setError(error?.message ?? null);
        const rows = (data as SipRow[] | null) ?? [];
        setSips(rows);

        // Google spots store only their ID, so names are fetched live (one billed lookup per distinct spot).
        const ids = [...new Set(rows.map((r) => r.places?.google_place_id).filter((id): id is string => !!id))];
        try {
          const found = await googleDetails(ids);
          if (!cancelled) setGoogle(new Map(found.map((p) => [p.placeId, p])));
        } catch {
          if (!cancelled) setError('Could not load cafe names from Google.');
        }
      })();
      return () => {
        cancelled = true;
      };
    }, []),
  );

  const spotOf = (s: SipRow) => {
    const gid = s.places?.google_place_id;
    if (!gid) return [s.places?.name, s.places?.area];
    const g = google.get(gid);
    return g ? [g.name, g.area] : ['…'];
  };
  const anyGoogle = sips?.some((s) => s.places?.google_place_id);

  return (
    <ThemedView style={styles.flex}>
      <ScrollView contentContainerStyle={[styles.container, { paddingTop: insets.top + 16 }]}>
        <ThemedText type="title">Profile</ThemedText>
        <ThemedText style={{ fontWeight: '600' }}>Your sips</ThemedText>

        {error && (
          <ThemedText type="small" style={{ color: theme.error, opacity: 1 }} accessibilityRole="alert">
            {error}
          </ThemedText>
        )}
        {sips?.length === 0 && <ThemedText type="small">No sips yet. Tap Log to add your first.</ThemedText>}
        {sips?.map((s) => (
          <Pressable
            key={s.id}
            onPress={() => router.push({ pathname: '/cafe/[id]', params: { id: s.place_id } })}
            accessibilityRole="button"
            style={[styles.card, { backgroundColor: theme.card }]}>
            <ThemedText style={{ fontWeight: '600' }}>{s.drink_name}</ThemedText>
            <ThemedText type="small">{spotOf(s).filter(Boolean).join(' · ')}</ThemedText>
            <ThemedText type="small">
              <ThemedText type="small" style={{ color: theme.star, opacity: 1 }}>★ {s.taste}</ThemedText> · {s.sipped_on}
            </ThemedText>
          </Pressable>
        ))}
        {anyGoogle && <GoogleAttribution />}

        <Pressable onPress={() => supabase.auth.signOut()} accessibilityRole="button" style={styles.signOut}>
          <ThemedText type="small">Sign out</ThemedText>
        </Pressable>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 12, padding: 20, paddingBottom: 120 },
  card: { gap: 2, padding: 14, borderRadius: 14 },
  signOut: { alignSelf: 'center', padding: 12, marginTop: 12 },
});
