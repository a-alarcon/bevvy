import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { tileFill } from '@/components/sip-card';
import { spotColor } from '@/lib/lists';
import { useTheme } from '@/theme';

/** The 2x2 color grid that stands for a list (design p.74): one square per spot, faint where there are fewer than 4. */
export function ListMosaic({ placeIds, style, radius = 18 }: { placeIds: string[]; style?: StyleProp<ViewStyle>; radius?: number }) {
  const theme = useTheme();
  const cell = (i: number) => (
    <View key={i} style={[styles.cell, placeIds[i] ? tileFill(spotColor(theme, placeIds[i])) : { backgroundColor: theme.text + '14' }]} />
  );
  return (
    <View style={[styles.grid, { borderRadius: radius }, style]}>
      <View style={styles.row}>{[cell(0), cell(1)]}</View>
      <View style={styles.row}>{[cell(2), cell(3)]}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: 2, overflow: 'hidden', aspectRatio: 1 },
  row: { flex: 1, flexDirection: 'row', gap: 2 },
  cell: { flex: 1 },
});
