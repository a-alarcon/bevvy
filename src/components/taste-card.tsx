import { SymbolView } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/pressable';
import { drinkColor } from '@/components/sip-card';
import { ThemedText } from '@/components/themed-text';
import { TASTE_UNLOCK, type Taste } from '@/lib/taste';
import { fonts, useTheme } from '@/theme';

/** The drink-split bar and legend, shared by the profile card and the Taste profile page. */
export function TasteSplit({ taste }: { taste: Taste }) {
  const theme = useTheme();
  return (
    <>
      <View style={styles.bar}>
        {taste.types.map((t) => (
          <View key={t.type} style={[styles.segment, { flex: t.pct || 1, backgroundColor: drinkColor(theme, t.type) }]} />
        ))}
      </View>
      <View style={styles.legend}>
        {taste.types.map((t) => (
          <View key={t.type} style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: drinkColor(theme, t.type) }]} />
            <ThemedText type="small" style={{ opacity: 1 }}>
              {t.label} {t.pct}%
            </ThemedText>
          </View>
        ))}
      </View>
    </>
  );
}

/** "Your taste" on a profile: locked until TASTE_UNLOCK sips, then the split, top flavors and a link to the full page. */
export function TasteCard({
  taste,
  title,
  isMe,
  onOpen,
  shared = [],
}: {
  taste: Taste;
  title: string;
  isMe: boolean;
  onOpen: () => void;
  shared?: string[]; // drinks you both love, on someone else's profile
}) {
  const theme = useTheme();
  const locked = taste.total < TASTE_UNLOCK;
  if (locked && !isMe) return null;

  return (
    <View style={[styles.card, { backgroundColor: theme.card }]}>
      <View style={styles.row}>
        <ThemedText type="small" style={styles.caps}>
          {title}
        </ThemedText>
        {locked ? (
          <ThemedText type="small">🔒</ThemedText>
        ) : (
          <Pressable onPress={onOpen} accessibilityRole="button" hitSlop={8}>
            <ThemedText type="small" style={{ color: theme.star, opacity: 1 }}>
              See full profile ›
            </ThemedText>
          </Pressable>
        )}
      </View>

      {locked ? (
        <>
          <ThemedText style={styles.lockedTitle}>
            Log {TASTE_UNLOCK - taste.total} more {TASTE_UNLOCK - taste.total === 1 ? 'sip' : 'sips'} to unlock
          </ThemedText>
          <View style={styles.row}>
            <View style={[styles.track, { backgroundColor: theme.text + '18' }]}>
              <View
                style={{
                  width: `${(taste.total / TASTE_UNLOCK) * 100}%`,
                  height: '100%',
                  borderRadius: 4,
                  backgroundColor: theme.drink.matcha,
                }}
              />
            </View>
            <ThemedText type="small" style={{ opacity: 1 }}>
              {taste.total} / {TASTE_UNLOCK} sips
            </ThemedText>
          </View>
          <ThemedText type="small">We&apos;ll build your drink split and flavors from what you log.</ThemedText>
        </>
      ) : (
        <>
          <TasteSplit taste={taste} />
          {taste.flavors.length > 0 && (
            <View style={styles.legend}>
              {taste.flavors.slice(0, 3).map((f) => (
                <View key={f.name} style={[styles.chip, { backgroundColor: theme.bg }]}>
                  <ThemedText type="small" style={{ opacity: 1 }}>
                    {f.name}
                  </ThemedText>
                </View>
              ))}
            </View>
          )}
          {shared.length > 0 && (
            <View style={[styles.shared, { borderColor: theme.text + '22' }]}>
              <SymbolView name={{ ios: 'heart.fill', android: 'favorite' }} size={14} tintColor={theme.pink} />
              <ThemedText type="small" style={{ opacity: 1 }}>
                You both like {shared.length === 1 ? shared[0] : `${shared.slice(0, -1).join(', ')} and ${shared.at(-1)}`}
              </ThemedText>
            </View>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, padding: 16, gap: 10 },
  shared: { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  caps: { letterSpacing: 1.5, textTransform: 'uppercase', fontWeight: '700' },
  bar: { flexDirection: 'row', gap: 3, height: 10 },
  segment: { borderRadius: 5 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  chip: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 14 },
  lockedTitle: { fontFamily: fonts.serif, fontSize: 24, lineHeight: 30, fontWeight: '700', opacity: 0.45 },
  track: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' },
});
