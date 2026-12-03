import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable } from '@/components/pressable';
import { PassportStamp } from '@/components/passport-stamp';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useProfile } from '@/hooks/use-profile';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

/** Shown after your first sip at a cafe. id = the place; n = its number in your passport; day = the sip's date. */
// shortcut: no confetti animation or Share stamp (plan step 20).
export default function StampScreen() {
  const { id, n, day } = useLocalSearchParams<{ id: string; n: string; day: string }>();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { userId } = useProfile();
  const [place, setPlace] = useState<{ name: string | null; area: string | null } | null>(null);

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
          {place && <PassportStamp name={place.name} area={place.area} day={day} index={number - 1} size={170} />}
        </View>
        <ThemedText style={styles.title} accessibilityRole="header">
          Stamp collected!
        </ThemedText>
        <ThemedText style={{ opacity: 0.7 }}>{[place?.name, place?.area?.split(',')[0]].filter(Boolean).join(' · ')}</ThemedText>
        <View style={[styles.pill, { backgroundColor: theme.card }]}>
          <ThemedText type="small" style={{ opacity: 1, fontWeight: '600' }}>
            New cafe · #{number} in your passport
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
      <Pressable onPress={() => router.back()} accessibilityRole="button" style={styles.later}>
        <ThemedText type="small" style={{ color: theme.star, opacity: 1 }}>
          Done
        </ThemedText>
      </Pressable>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, paddingHorizontal: 20 },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  disc: { width: 230, height: 230, borderRadius: 115, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  title: { fontFamily: fonts.serif, fontSize: 34, lineHeight: 40, fontWeight: '700' },
  pill: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 14 },
  button: { minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  later: { alignSelf: 'center', padding: 14 },
});
