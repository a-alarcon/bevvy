import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable } from '@/components/pressable';
import { GoogleAttribution } from '@/components/google-attribution';
import { SipForm } from '@/components/sip-form';
import { SpotPicker, type Place } from '@/components/spot-picker';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useProfile } from '@/hooks/use-profile';
import { savePhotos } from '@/lib/photos';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme';

// shortcut: no drink modifiers, menu items, events or vendors yet; add with later build steps.
export default function LogScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [place, setPlace] = useState<Place | null>(null);
  const { userId } = useProfile();
  const [formKey, setFormKey] = useState(0); // bumping it gives a fresh, empty form
  // From a cafe page (placeId) or a drink page (drinkName, drinkType).
  const { placeId, drinkName, drinkType } = useLocalSearchParams<{ placeId?: string; drinkName?: string; drinkType?: string }>();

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
        <ScrollView contentContainerStyle={[styles.container, { paddingTop: insets.top + 16 }]} keyboardShouldPersistTaps="handled">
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
                key={`${formKey}-${drinkName ?? ''}`}
                prefill={drinkName ? { drink_name: drinkName, drink_type: drinkType ?? null } : undefined}
                submitLabel="Post sip"
                onSubmit={async (fields, photos) => {
                  if (!place || !userId) return 'Pick a spot first.'; // a real check, not `place!`: the React Compiler can run that during render
                  const { data, error } = await supabase
                    .from('sips')
                    .insert({ ...fields, place_id: place.id })
                    .select('id')
                    .single();
                  if (error) return error.message;
                  // The sip is saved either way; don't leave the form up, or posting again would duplicate it.
                  await savePhotos(userId, data.id, photos).catch((e: Error) =>
                    Alert.alert('Sip posted, photos did not upload', `${e.message}\n\nYou can add them with Edit sip.`),
                  );
                  // First sip at this cafe = a new passport stamp.
                  const { data: mine } = await supabase.from('sips').select('place_id').eq('user_id', userId);
                  const atThisCafe = (mine ?? []).filter((s) => s.place_id === place.id).length;
                  const stampNumber = new Set((mine ?? []).map((s) => s.place_id)).size;
                  setPlace(null);
                  setFormKey((k) => k + 1);
                  router.setParams({ placeId: undefined, drinkName: undefined, drinkType: undefined }); // so they can prefill again next time
                  router.navigate('/(tabs)/(profile)/profile');
                  if (atThisCafe === 1) {
                    router.push({ pathname: '/stamp/[id]', params: { id: place.id, n: String(stampNumber), day: fields.sipped_on } });
                  }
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
