import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Confetti } from '@/components/confetti';
import { Pressable } from '@/components/pressable';
import { PassportStamp } from '@/components/passport-stamp';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useProfile } from '@/hooks/use-profile';
import { KIND_LABEL, type EventKind } from '@/lib/events';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

/**
 * Shown after your first sip at a cafe. id = the place; n = its number in your passport; day = the sip's date.
 * With event = an event id, it's that event's sticker instead (design p.40).
 */
export default function StampScreen() {
  const { id, n, day, event } = useLocalSearchParams<{ id: string; n: string; day: string; event?: string }>();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { userId } = useProfile();
  const [place, setPlace] = useState<{ name: string | null; area: string | null } | null>(null);
  const [ev, setEv] = useState<{ name: string; kind: EventKind; starts_at: string; ends_at: string } | null>(null);

  useEffect(() => {
    if (event) supabase.from('events').select('name, kind, starts_at, ends_at').eq('id', event).single().then(({ data }) => setEv(data));
  }, [event]);

  useEffect(() => {
    supabase.from('places').select('name, area').eq('id', id).single().then(({ data }) => setPlace(data));
  }, [id]);

  const number = Number(n) || 1;

  return (
    <ThemedView style={[styles.flex, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}>
      <Pressable
        onPress={() => router.back()}
        accessibilityRole="button"
        accessibilityLabel="Close"
        hitSlop={8}
        style={[styles.close, { backgroundColor: theme.card }]}>
        <ThemedText>✕</ThemedText>
      </Pressable>

      <View style={styles.center}>
        <View style={[styles.disc, { backgroundColor: theme.paper }]}>
          {event
            ? ev && <PassportStamp name={ev.name} area={KIND_LABEL[ev.kind]} day={day} index={number} size={170} />
            : place && <PassportStamp name={place.name} area={place.area} day={day} index={number - 1} size={170} />}
        </View>
        <ThemedText style={styles.title} accessibilityRole="header">
          {event ? 'Sticker collected!' : 'Stamp collected!'}
        </ThemedText>
        <ThemedText style={{ opacity: 0.7 }}>{[place?.name, place?.area?.split(',')[0]].filter(Boolean).join(' · ')}</ThemedText>
        <View style={[styles.pill, { backgroundColor: theme.card }]}>
          <ThemedText type="small" style={{ opacity: 1, fontWeight: '600' }}>
            {ev ? `Limited · ${range(ev.starts_at, ev.ends_at)} only` : `New cafe · #${number} in your passport`}
          </ThemedText>
        </View>
      </View>

      <Pressable
        onPress={() => {
          if (!userId) return;
          router.back(); // close the stamp, then open the passport inside the Profile tab
          router.navigate({ pathname: '/(tabs)/(profile)/visits/[id]', params: { id: userId, tab: 'passport' } });
        }}
        accessibilityRole="button"
        style={[styles.button, { backgroundColor: theme.primary }]}>
        <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>View passport</ThemedText>
      </Pressable>
      <Pressable
        onPress={() =>
          router.push({
            pathname: '/share',
            params: event ? { kind: 'sticker', id: event, day, n: String(number) } : { kind: 'stamp', id, day, n: String(number) },
          })
        }
        accessibilityRole="button"
        style={[styles.button, styles.second, { backgroundColor: theme.card }]}>
        <ThemedText style={{ fontWeight: '600' }}>{event ? 'Share sticker' : 'Share stamp'}</ThemedText>
      </Pressable>
      <Pressable onPress={() => router.back()} accessibilityRole="button" style={styles.later}>
        <ThemedText type="small" style={{ color: theme.star, opacity: 1 }}>
          Done
        </ThemedText>
      </Pressable>
      <Confetti />
    </ThemedView>
  );
}

const short = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const range = (a: string, b: string) => (short(a) === short(b) ? short(a) : `${short(a)}–${short(b)}`);

const styles = StyleSheet.create({
  flex: { flex: 1, paddingHorizontal: 20 },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  disc: { width: 230, height: 230, borderRadius: 115, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  title: { fontFamily: fonts.serif, fontSize: 34, lineHeight: 40, fontWeight: '700' },
  pill: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 14 },
  button: { minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  second: { marginTop: 10 },
  later: { alignSelf: 'center', padding: 14 },
});
