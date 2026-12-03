import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GoogleAttribution } from '@/components/google-attribution';
import { SipForm } from '@/components/sip-form';
import { SpotPicker, type Place } from '@/components/spot-picker';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme';

// shortcut: no photos, flavor tags, events, vendors or date picker yet (date = today); add with later build steps.
export default function LogScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [place, setPlace] = useState<Place | null>(null);
  const [formKey, setFormKey] = useState(0); // bumping it gives a fresh, empty form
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

              <SipForm
                key={formKey}
                submitLabel="Post sip"
                onSubmit={async (fields) => {
                  if (!place) return 'Pick a spot first.'; // a real check, not `place!`: the React Compiler can run that during render
                  const { error } = await supabase.from('sips').insert({ ...fields, place_id: place.id });
                  if (error) return error.message;
                  setPlace(null);
                  setFormKey((k) => k + 1);
                  router.setParams({ placeId: undefined }); // so the same cafe can prefill again next time
                  router.navigate('/profile');
                  return null;
                }}
              />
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
});
