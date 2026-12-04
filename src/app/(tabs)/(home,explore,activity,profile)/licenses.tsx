import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/back-header';
import { SettingsGroup } from '@/components/settings-rows';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import LICENSES from '@/lib/licenses.json';
import { useTheme } from '@/theme';

// Map data credits, which aren't npm packages.
const DATA = [
  { name: 'OpenStreetMap', note: '© OpenStreetMap contributors, ODbL' },
  { name: 'Photon search by Komoot', note: 'Search over OpenStreetMap data' },
  { name: 'Apple Maps / Google Maps', note: 'Map tiles, under their own terms' },
];

/** Open-source licenses (design p.94). The package list comes from `npm run licenses`. */
export default function LicensesScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const row = (name: string, sub: string, i: number) => (
    <View key={name} style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.text + '22' }]}>
      <ThemedText style={{ fontWeight: '600' }}>{name}</ThemedText>
      <ThemedText type="small">{sub}</ThemedText>
    </View>
  );
  return (
    <ThemedView style={styles.flex}>
      <BackHeader title="Licenses" />
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 40 }]}>
        <ThemedText type="small">Bevvy is built with these open-source projects. Thank you to everyone who makes them.</ThemedText>
        <SettingsGroup label="Map data">{DATA.map((d, i) => row(d.name, d.note, i))}</SettingsGroup>
        <SettingsGroup label={`Packages · ${LICENSES.length}`}>
          {LICENSES.map((p, i) => row(p.name, `${p.version} · ${p.license}`, i))}
        </SettingsGroup>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 18, padding: 20, paddingTop: 4 },
  row: { paddingVertical: 10, gap: 2 },
});
