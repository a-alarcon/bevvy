import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import MapView, { Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable } from '@/components/pressable';
import { BackHeader } from '@/components/back-header';
import { ChipRow } from '@/components/chip-row';
import { MapPin, pinAnchor } from '@/components/map-pin';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { cityRegion } from '@/lib/location';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

// Values match the checks in 20261206000000_suggestions.sql.
const TYPES = [
  { value: 'cafe', label: 'Cafe' },
  { value: 'popup', label: 'Pop-up' },
  { value: 'kiosk', label: 'Kiosk' },
  { value: 'roastery', label: 'Roastery' },
] as const;
const REASONS = [
  { value: 'closed', label: 'Permanently closed' },
  { value: 'location', label: 'Wrong address or location' },
  { value: 'hours', label: 'Hours are wrong' },
  { value: 'menu', label: 'Menu or prices changed' },
  { value: 'other', label: 'Something else' },
] as const;
const cleanInstagram = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '')
    .slice(0, 30);

/**
 * Suggest a new spot (design p.27–28), or, with placeId, a fix to one (p.29). Then a thank-you (p.30).
 * name pre-fills the spot name, e.g. from a search with no results.
 */
// shortcut: no "Pin on map", Google Maps link, next appearance or photo; suggestions are reviewed by hand in the dashboard.
export default function SuggestScreen() {
  const { placeId, name: startName } = useLocalSearchParams<{ placeId?: string; name?: string }>();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const isEdit = !!placeId;
  const [place, setPlace] = useState<{ name: string | null; area: string | null } | null>(null);
  const [name, setName] = useState(startName ?? '');
  const [address, setAddress] = useState('');
  const [type, setType] = useState<(typeof TYPES)[number]['value'] | null>('cafe');
  const [noLocation, setNoLocation] = useState(false);
  const [instagram, setInstagram] = useState('');
  const [reason, setReason] = useState<(typeof REASONS)[number]['value'] | null>(null);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pinning, setPinning] = useState(false); // the map takes taps once you press "Pin on map"
  const [pin, setPin] = useState<{ latitude: number; longitude: number } | null>(null);
  const map = useRef<MapView>(null);
  const scheme = useColorScheme();

  // Starts on the address you typed (if the phone can find it), zoomed in enough to pick the right building.
  async function startPinning() {
    setPinning(true);
    const r = address.trim() ? await cityRegion(address.trim()) : null;
    if (r) map.current?.animateToRegion({ ...r, latitudeDelta: 0.008, longitudeDelta: 0.008 }, 400);
  }

  useEffect(() => {
    if (placeId)
      supabase
        .from('places')
        .select('name, area')
        .eq('id', placeId)
        .single()
        .then(({ data }) => setPlace(data));
  }, [placeId]);

  // Pop-ups and online vendors may have no fixed address; then Instagram is how we find them.
  const mobile = type === 'popup' && noLocation;
  const ready = isEdit ? !!reason : !!name.trim() && !!type && (mobile ? !!instagram : !!address.trim());

  async function send() {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    const { error } = await supabase.from('suggestions').insert(
      isEdit
        ? { kind: 'edit', place_id: placeId, reason, notes: notes.trim() || null }
        : {
            kind: 'spot',
            name: name.trim(),
            spot_type: type,
            no_fixed_location: mobile,
            address: mobile ? null : address.trim(),
            lat: mobile || !pin ? null : pin.latitude,
            lng: mobile || !pin ? null : pin.longitude,
            instagram: instagram || null,
            notes: notes.trim() || null,
          },
    );
    setBusy(false);
    if (error) setError(error.message);
    else setSent(true);
  }

  const input = [styles.input, { color: theme.text, backgroundColor: theme.card, borderColor: theme.text + '22' }];
  const label = (text: string) => (
    <ThemedText type="small" style={styles.label}>
      {text}
    </ThemedText>
  );

  if (sent) {
    return (
      <ThemedView style={[styles.flex, styles.thanks, { paddingBottom: insets.bottom + 20 }]}>
        <View style={styles.thanksBody}>
          <ThemedText style={styles.big}>Thanks!</ThemedText>
          <ThemedText style={styles.center}>We&apos;ll review your suggestion and update the map if it checks out.</ThemedText>
        </View>
        <Pressable onPress={() => router.back()} accessibilityRole="button" style={[styles.button, { backgroundColor: theme.primary }]}>
          <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>Done</ThemedText>
        </Pressable>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.flex}>
      <BackHeader title={isEdit ? 'Suggest an edit' : 'Suggest a spot'} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 40 }]} keyboardShouldPersistTaps="handled">
          {isEdit ? (
            <>
              <ThemedText style={{ fontWeight: '600' }}>{[place?.name, place?.area?.split(',')[0]].filter(Boolean).join(' · ')}</ThemedText>
              <ChipRow label="What needs fixing?" options={REASONS} value={reason} onChange={setReason} />
            </>
          ) : (
            <>
              {label('Name *')}
              <TextInput
                style={input}
                value={name}
                onChangeText={setName}
                maxLength={80}
                placeholder="e.g. Matchabar Annex"
                placeholderTextColor={theme.text + '66'}
                accessibilityLabel="Spot name"
              />
              <ChipRow label="Type" options={TYPES} value={type} onChange={setType} />
              {type === 'popup' && (
                <View style={styles.switchRow}>
                  <View style={styles.flex}>
                    <ThemedText>No fixed location</ThemedText>
                    <ThemedText type="small">Pop-ups and online-only vendors</ThemedText>
                  </View>
                  <Switch
                    value={noLocation}
                    onValueChange={setNoLocation}
                    trackColor={{ true: theme.drink.matcha }}
                    accessibilityLabel="No fixed location"
                  />
                </View>
              )}
              {!mobile && (
                <>
                  {label('Address or area *')}
                  <TextInput
                    style={input}
                    value={address}
                    onChangeText={setAddress}
                    maxLength={200}
                    placeholder="Street, building, or neighborhood"
                    placeholderTextColor={theme.text + '66'}
                    accessibilityLabel="Address or area"
                  />
                  {/* Map preview with "Pin on map" (design p.28): optional, but it saves us guessing which branch. */}
                  <View style={[styles.mapBox, { backgroundColor: theme.card }]}>
                    <MapView
                      ref={map}
                      style={StyleSheet.absoluteFill}
                      initialRegion={MANILA}
                      mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
                      userInterfaceStyle={scheme === 'dark' ? 'dark' : 'light'}
                      showsPointsOfInterests={false}
                      scrollEnabled={pinning}
                      zoomEnabled={pinning}
                      rotateEnabled={false}
                      pitchEnabled={false}
                      toolbarEnabled={false}
                      onPress={pinning ? (e) => setPin(e.nativeEvent.coordinate) : undefined}
                      accessibilityLabel={pin ? 'Map with your pin' : 'Map'}>
                      {pin && (
                        <Marker
                          coordinate={pin}
                          {...pinAnchor()}
                          draggable
                          onDragEnd={(e) => setPin(e.nativeEvent.coordinate)}>
                          <MapPin color={theme.pink} />
                        </Marker>
                      )}
                    </MapView>
                    {!pinning && (
                      <Pressable
                        onPress={startPinning}
                        accessibilityRole="button"
                        style={[styles.pinButton, { backgroundColor: theme.card + 'F2' }]}>
                        <SymbolView name={{ ios: 'mappin', android: 'place' }} size={16} tintColor={theme.pink} />
                        <ThemedText style={{ fontWeight: '600' }}>Pin on map</ThemedText>
                      </Pressable>
                    )}
                  </View>
                  {pinning && (
                    <ThemedText type="small">
                      {pin ? 'Pinned. Drag the pin or tap somewhere else to move it.' : 'Tap the map where the spot is.'}
                    </ThemedText>
                  )}
                </>
              )}
              {label(mobile ? 'Instagram handle *' : 'Instagram')}
              <TextInput
                style={input}
                value={instagram}
                onChangeText={(t) => setInstagram(cleanInstagram(t))}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="@handle"
                placeholderTextColor={theme.text + '66'}
                accessibilityLabel="Instagram handle"
              />
              <ThemedText type="small">Helps us verify it.</ThemedText>
            </>
          )}

          {label(isEdit ? 'Details' : 'Anything else?')}
          <TextInput
            style={[input, styles.notes]}
            value={notes}
            onChangeText={setNotes}
            maxLength={1000}
            multiline
            placeholder={isEdit ? "Tell us what's changed" : 'Opening hours, what they’re known for…'}
            placeholderTextColor={theme.text + '66'}
            accessibilityLabel="Details"
          />

          {error && (
            <ThemedText type="small" style={{ color: theme.error, opacity: 1 }} accessibilityRole="alert">
              {error}
            </ThemedText>
          )}
          <Pressable
            onPress={send}
            disabled={!ready || busy}
            accessibilityRole="button"
            accessibilityState={{ disabled: !ready, busy }}
            style={[styles.button, { backgroundColor: theme.primary, opacity: ready ? 1 : 0.5 }]}>
            {busy ? (
              <ActivityIndicator color={theme.onPrimary} />
            ) : (
              <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>Send suggestion</ThemedText>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const MANILA = { latitude: 14.5995, longitude: 120.9842, latitudeDelta: 0.15, longitudeDelta: 0.15 };

const styles = StyleSheet.create({
  mapBox: { height: 180, borderRadius: 20, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  pinButton: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 18, minHeight: 44, borderRadius: 22 },
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  container: { gap: 10, padding: 20, paddingTop: 4 },
  label: { textTransform: 'uppercase', letterSpacing: 1, fontSize: 12, marginTop: 8 },
  input: { fontFamily: fonts.sans, fontSize: 17, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14 },
  notes: { minHeight: 100, textAlignVertical: 'top' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  button: { minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  thanks: { padding: 20 },
  thanksBody: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  big: { fontFamily: fonts.serif, fontSize: 34, lineHeight: 40, fontWeight: '700' },
});
