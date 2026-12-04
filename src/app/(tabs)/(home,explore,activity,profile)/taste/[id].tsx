import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/back-header';
import { drinkColor } from '@/components/sip-card';
import { TasteSplit } from '@/components/taste-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { loadTaste, type Taste } from '@/lib/taste';
import { fonts, useTheme } from '@/theme';

// shortcut: no "How you like it" (sweetness, milk, iced): sips don't record those yet. No Share my taste (plan step 20).
export default function TasteScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const [taste, setTaste] = useState<Taste | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      loadTaste(id).then((r) => {
        if (cancelled) return;
        setTaste(r.taste);
        setError(r.error);
      });
      return () => {
        cancelled = true;
      };
    }, [id]),
  );

  const meter = (key: string, label: string, right: string, pct: number, color: string) => (
    <View key={key} style={styles.meter} accessible accessibilityLabel={`${label}, ${right}`}>
      <View style={styles.row}>
        <ThemedText>{label}</ThemedText>
        <ThemedText type="small">{right}</ThemedText>
      </View>
      <View style={[styles.track, { backgroundColor: theme.text + '14' }]}>
        <View style={{ width: `${pct}%`, height: '100%', borderRadius: 4, backgroundColor: color }} />
      </View>
    </View>
  );

  const colors = [theme.pink, theme.drink.matcha, theme.drink.hojicha, theme.drink.coffee];
  const maxFlavor = taste?.flavors[0]?.count ?? 1;

  return (
    <ThemedView style={styles.flex}>
      <BackHeader title="Taste profile" />
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 40 }]}>
        {error && <ThemedText style={{ color: theme.error }}>{error}</ThemedText>}
        {taste && (
          <>
            <View style={[styles.card, { backgroundColor: theme.card }]}>
              <TasteSplit taste={taste} />
            </View>

            <ThemedText style={styles.heading}>What you order</ThemedText>
            <View style={[styles.card, { backgroundColor: theme.card }]}>
              {taste.types.map((t) =>
                meter(t.type, t.label, `${t.pct}% · ★ ${t.avg.toFixed(1)}`, t.pct, drinkColor(theme, t.type)),
              )}
            </View>

            {taste.flavors.length > 0 && (
              <>
                <ThemedText style={styles.heading}>Flavors you love</ThemedText>
                <View style={[styles.card, styles.chips, { backgroundColor: theme.card }]}>
                  {taste.flavors.slice(0, 8).map((f) => {
                    const big = 0.6 + 0.4 * (f.count / maxFlavor); // the most-tagged flavors read bigger
                    return (
                      <View key={f.name} style={[styles.chip, { backgroundColor: theme.pink + '33', paddingVertical: 6 * big }]}>
                        <ThemedText style={{ fontSize: 13 + 7 * (big - 0.6) * 2.5, fontWeight: '600' }}>
                          {f.name}{' '}
                          <ThemedText type="small">{f.count}</ThemedText>
                        </ThemedText>
                      </View>
                    );
                  })}
                </View>
              </>
            )}

            <ThemedText style={styles.heading}>Where you sip</ThemedText>
            <View style={[styles.card, { backgroundColor: theme.card }]}>
              {taste.places.map((p, i) => meter(p.name, p.name, `${p.pct}%`, p.pct, colors[i % colors.length]))}
            </View>

            <ThemedText type="small" style={styles.center}>
              Based on {taste.total} {taste.total === 1 ? 'sip' : 'sips'}. Updates as you log.
            </ThemedText>
          </>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 12, padding: 20, paddingTop: 4 },
  heading: { fontFamily: fonts.serif, fontSize: 22, fontWeight: '600', marginTop: 8 },
  card: { borderRadius: 18, padding: 16, gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, borderRadius: 18 },
  meter: { gap: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  center: { textAlign: 'center' },
});
