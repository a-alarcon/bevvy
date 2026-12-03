import { Platform, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { stampDate } from '@/lib/visits';
import { useTheme, type Theme } from '@/theme';

const INKS = (t: Theme) => [t.drink.ube, t.drink.matcha, t.drink.hojicha, t.pink, t.drink.coffee];
const SHAPES = ['circle', 'square', 'dashed'] as const;
const mono = Platform.select({ ios: 'Menlo', default: 'monospace' });

/**
 * An ink stamp for a cafe; shape and color vary by its number so a page of stamps looks hand-collected.
 * sticker = a filled pink pop-up/event sticker instead (design p.66).
 */
export function PassportStamp({
  name,
  area,
  day,
  index,
  size = 104,
  sticker = false,
}: {
  name: string | null;
  area: string | null;
  day: string;
  index: number;
  size?: number;
  sticker?: boolean;
}) {
  const theme = useTheme();
  const ink = sticker ? '#FFFDF7' : INKS(theme)[index % 5];
  const shape = sticker ? 'circle' : SHAPES[index % 3];
  const scale = size / 104;

  return (
    <View
      accessible
      accessibilityLabel={`Stamp: ${name}, ${area ?? ''}, ${day}`}
      style={[
        styles.outer,
        {
          width: size,
          height: size,
          borderColor: sticker ? theme.pink : ink,
          backgroundColor: sticker ? theme.pink : undefined,
          borderRadius: shape === 'circle' ? size / 2 : 14 * scale,
          borderStyle: shape === 'dashed' ? 'dashed' : 'solid',
          transform: [{ rotate: `${((index * 37) % 11) - 5}deg` }], // a slight, stable tilt
        },
      ]}>
      <View
        style={[
          styles.inner,
          { borderColor: ink, borderRadius: shape === 'circle' ? size / 2 : 10 * scale, padding: 6 * scale },
        ]}>
        <ThemedText numberOfLines={2} style={[styles.name, { color: ink, fontSize: 12 * scale, lineHeight: 14 * scale }]}>
          {name?.toUpperCase()}
        </ThemedText>
        {area && (
          <ThemedText numberOfLines={1} style={[styles.small, { color: ink, fontSize: 8 * scale }]}>
            {area.split(',')[0].toUpperCase()}
          </ThemedText>
        )}
        <View style={[styles.rule, { backgroundColor: ink }]} />
        <ThemedText style={[styles.small, { color: ink, fontSize: 8 * scale, fontFamily: mono }]}>{stampDate(day)}</ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { borderWidth: 2, padding: 4, opacity: 0.9 },
  inner: { flex: 1, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  name: { fontWeight: '800', textAlign: 'center', letterSpacing: 0.5 },
  small: { textAlign: 'center', letterSpacing: 1, opacity: 1 },
  rule: { height: 1, width: '60%', marginVertical: 3 },
});
