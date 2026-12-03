import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable } from '@/components/pressable';
import { GoogleAttribution } from '@/components/google-attribution';
import { SipForm } from '@/components/sip-form';
import { SpotPicker, type Place } from '@/components/spot-picker';
import { TabHeader } from '@/components/tab-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useProfile } from '@/hooks/use-profile';
import { savePhotos } from '@/lib/photos';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme';

// shortcut: no drink modifiers or menu items; events are offered only when they run today (or you came from the event page).
export default function LogScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [place, setPlace] = useState<Place | null>(null);
  const { userId } = useProfile();
  const [formKey, setFormKey] = useState(0); // bumping it gives a fresh, empty form
  // From a cafe page (placeId) or a drink page (drinkName, drinkType).
  const { placeId, drinkName, drinkType, eventId } = useLocalSearchParams<{
    placeId?: string;
    drinkName?: string;
    drinkType?: string;
    eventId?: string;
  }>();
  // Kept with the spot they were loaded for, so changing spots never shows the old spot's events.
  const [found, setFound] = useState<{ spot: string; events: { id: string; name: string }[] } | null>(null);
  const [picked, setAtEvent] = useState<string | null>(null);
  const spotId = place?.id;
  const events = found && found.spot === spotId ? found.events : [];
  const atEvent = events.some((e) => e.id === picked) ? picked : null;

  // "Which event?" (design p.37): events at this spot today, and the one you came from.
  useEffect(() => {
    if (!spotId) return;
    let cancelled = false;
    (async () => {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const end = new Date(start.getTime() + 86400000);
      const { data: joins } = await supabase.from('event_vendors').select('event_id').eq('place_id', spotId);
      const ids = [...(joins ?? []).map((j) => j.event_id), ...(eventId ? [eventId] : [])];
      const here = ids.length ? `venue_id.eq.${spotId},id.in.(${ids.join(',')})` : `venue_id.eq.${spotId}`;
      const { data } = await supabase.from('events').select('id, name, starts_at, ends_at').or(here).limit(20);
      if (cancelled) return;
      const today = (data ?? []).filter(
        (e) => e.id === eventId || (new Date(e.starts_at) < end && new Date(e.ends_at) >= start),
      );
      setFound({ spot: spotId, events: today });
      setAtEvent(eventId && today.some((e) => e.id === eventId) ? eventId : null);
    })();
    return () => {
      cancelled = true;
    };
  }, [spotId, eventId]);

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
        <ScrollView contentContainerStyle={[styles.container, { paddingTop: insets.top + 8 }]} keyboardShouldPersistTaps="handled">
          <TabHeader title="Log a sip" />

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

              {events.length > 0 && (
                <View style={styles.events}>
                  <ThemedText type="small">At an event?</ThemedText>
                  {events.map((e) => {
                    const on = atEvent === e.id;
                    return (
                      <Pressable
                        key={e.id}
                        onPress={() => setAtEvent(on ? null : e.id)}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: on }}
                        style={[styles.card, { backgroundColor: on ? theme.primary : theme.card }]}>
                        <ThemedText style={{ flex: 1, fontWeight: '600', color: on ? theme.onPrimary : theme.text }}>{e.name}</ThemedText>
                        <ThemedText style={{ color: on ? theme.onPrimary : theme.text }}>{on ? '✓' : '+'}</ThemedText>
                      </Pressable>
                    );
                  })}
                </View>
              )}

              <SipForm
                key={`${formKey}-${drinkName ?? ''}`}
                prefill={drinkName ? { drink_name: drinkName, drink_type: drinkType ?? null } : undefined}
                submitLabel="Post sip"
                onSubmit={async (fields, photos) => {
                  if (!place || !userId) return 'Pick a spot first.'; // a real check, not `place!`: the React Compiler can run that during render
                  const { data, error } = await supabase
                    .from('sips')
                    .insert({ ...fields, place_id: place.id, event_id: atEvent })
                    .select('id')
                    .single();
                  if (error) return error.message;
                  // The sip is saved either way; don't leave the form up, or posting again would duplicate it.
                  await savePhotos(userId, data.id, photos).catch((e: Error) =>
                    Alert.alert('Sip posted, photos did not upload', `${e.message}\n\nYou can add them with Edit sip.`),
                  );
                  // First sip at this cafe = a new passport stamp.
                  const { data: mine } = await supabase.from('sips').select('place_id, event_id').eq('user_id', userId);
                  const atThisCafe = (mine ?? []).filter((s) => s.place_id === place.id).length;
                  // First sip at an event = its sticker, shown instead of the cafe stamp.
                  const sticker = atEvent && (mine ?? []).filter((s) => s.event_id === atEvent).length === 1 ? atEvent : null;
                  const stampNumber = new Set((mine ?? []).map((s) => s.place_id)).size;
                  setPlace(null);
                  setFormKey((k) => k + 1);
                  router.setParams({ placeId: undefined, drinkName: undefined, drinkType: undefined, eventId: undefined }); // so they can prefill again next time
                  router.navigate('/(tabs)/(profile)/profile');
                  if (sticker) {
                    router.push({ pathname: '/stamp/[id]', params: { id: place.id, n: String(stampNumber), day: fields.sipped_on, event: sticker } });
                  } else if (atThisCafe === 1) {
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
  events: { gap: 8 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14 },
});
