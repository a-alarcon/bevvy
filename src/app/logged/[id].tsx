import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable } from '@/components/pressable';
import { drinkColor, tileFill } from '@/components/sip-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useProfile } from '@/hooks/use-profile';
import { supabase } from '@/lib/supabase';
import { loadTaste, TASTE_UNLOCK, type Taste } from '@/lib/taste';
import { fonts, useTheme } from '@/theme';

/**
 * Shown after a sip at a cafe you've already stamped (design p.41–42). id = the sip; n = your visit number there.
 * Your taste profile's progress below: sips left until it unlocks, or your top drinks once it has.
 */
export default function LoggedScreen() {
  const { id, n } = useLocalSearchParams<{ id: string; n: string }>();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { userId } = useProfile();
  const [sip, setSip] = useState<{ drink_name: string; drink_type: string; places: { name: string | null } | null } | null>(null);
  const [taste, setTaste] = useState<Taste | null>(null);

  useEffect(() => {
    supabase
      .from('sips')
      .select('drink_name, drink_type, places(name)')
      .eq('id', id)
      .single()
      .then(({ data }) => setSip(data as unknown as typeof sip));
  }, [id]);

  useEffect(() => {
    if (userId) loadTaste(userId).then((t) => setTaste(t.taste));
  }, [userId]);

  const left = taste ? Math.max(0, TASTE_UNLOCK - taste.total) : null;
  const color = sip ? drinkColor(theme, sip.drink_type) : theme.pink;

  return (
    <ThemedView style={[styles.flex, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}>
      <Pressable
        onPress={() => router.back()}
        accessibilityRole="button"
        accessibilityLabel="Close"
        hitSlop={8}
        style={[styles.close, { backgroundColor: theme.card }]}>
        <SymbolView name={{ ios: 'xmark', android: 'close' }} size={16} weight="semibold" tintColor={theme.text} />
      </Pressable>

      <View style={styles.center}>
        <View style={[styles.disc, tileFill(color)]}>
          <SymbolView name={{ ios: 'cup.and.saucer.fill', android: 'local_cafe' }} size={56} tintColor={theme.onDrink} />
        </View>
        <ThemedText style={styles.title} accessibilityRole="header">
          Sip logged!
        </ThemedText>
        <ThemedText style={styles.sub}>{[sip?.drink_name, sip?.places?.name].filter(Boolean).join(' · ')}</ThemedText>
        <View style={[styles.pill, { backgroundColor: theme.card }]}>
          <ThemedText type="small" style={{ opacity: 1, fontWeight: '600' }}>
            Visit #{Number(n) || 2} here
          </ThemedText>
        </View>

        {taste && left !== null && (
          <View style={[styles.card, { backgroundColor: theme.card }]}>
            <ThemedText type="small" style={styles.caps}>
              Your taste profile
            </ThemedText>
            {left > 0 ? (
              <>
                <ThemedText style={{ fontWeight: '600' }}>
                  {left} more {left === 1 ? 'sip' : 'sips'} to unlock it
                </ThemedText>
                <View
                  style={[styles.track, { backgroundColor: theme.text + '18' }]}
                  accessible
                  accessibilityLabel={`${taste.total} of ${TASTE_UNLOCK} sips`}>
                  <View style={[styles.fill, { width: `${(taste.total / TASTE_UNLOCK) * 100}%`, backgroundColor: theme.pink }]} />
                </View>
                <ThemedText type="small">
                  {taste.total} of {TASTE_UNLOCK} sips
                </ThemedText>
              </>
            ) : (
              taste.types.slice(0, 3).map((t) => (
                <View key={t.type} style={styles.typeRow} accessible accessibilityLabel={`${t.label}, ${t.pct}%`}>
                  <ThemedText style={styles.typeLabel} numberOfLines={1}>
                    {t.label}
                  </ThemedText>
                  <View style={[styles.track, styles.flexTrack, { backgroundColor: theme.text + '18' }]}>
                    <View style={[styles.fill, { width: `${t.pct}%`, backgroundColor: drinkColor(theme, t.type) }]} />
                  </View>
                  <ThemedText type="small" style={styles.pct}>
                    {t.pct}%
                  </ThemedText>
                </View>
              ))
            )}
          </View>
        )}
      </View>

      <Pressable
        onPress={() => {
          router.back();
          router.push({ pathname: '/sip/[id]', params: { id } });
        }}
        accessibilityRole="button"
        style={[styles.button, { backgroundColor: theme.primary }]}>
        <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>View sip</ThemedText>
      </Pressable>
      {left === 0 && userId && (
        <Pressable
          onPress={() => {
            router.back();
            router.push({ pathname: '/taste/[id]', params: { id: userId } });
          }}
          accessibilityRole="button"
          style={[styles.button, styles.second, { backgroundColor: theme.card }]}>
          <ThemedText style={{ fontWeight: '600' }}>See your taste profile</ThemedText>
        </Pressable>
      )}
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
  disc: { width: 150, height: 150, borderRadius: 75, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  title: { fontFamily: fonts.serif, fontSize: 34, lineHeight: 40, fontWeight: '700' },
  sub: { opacity: 0.7, textAlign: 'center' },
  pill: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 14 },
  card: { alignSelf: 'stretch', borderRadius: 20, padding: 16, gap: 8, marginTop: 16 },
  caps: { textTransform: 'uppercase', letterSpacing: 1, fontSize: 12 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  flexTrack: { flex: 1 },
  fill: { height: '100%', borderRadius: 4 },
  typeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  typeLabel: { width: 90, fontWeight: '600' },
  pct: { width: 40, textAlign: 'right', opacity: 1 },
  button: { minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  second: { marginTop: 10 },
  later: { alignSelf: 'center', padding: 14 },
});
