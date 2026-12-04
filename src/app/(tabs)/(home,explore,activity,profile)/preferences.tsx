import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/pressable';
import { BackHeader } from '@/components/back-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { savedAppearance, setAppearance, type AppearanceChoice } from '@/lib/appearance';
import { dark, light, useTheme, type Theme } from '@/theme';

const OPTIONS: { value: AppearanceChoice; label: string }[] = [
  { value: 'auto', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

// A tiny picture of a screen in the given colors.
function Preview({ t }: { t: Theme }) {
  return (
    <View style={[styles.preview, { backgroundColor: t.bg }]}>
      <View style={[styles.bar, { backgroundColor: t.text, width: '60%' }]} />
      <View style={[styles.bar, { backgroundColor: t.text, opacity: 0.4, width: '80%' }]} />
      <View style={[styles.chip, { backgroundColor: t.pink }]} />
    </View>
  );
}

// shortcut: units, default city, directions app, language and haptics rows are left out until they do something.
export default function PreferencesScreen() {
  const theme = useTheme();
  const [choice, setChoice] = useState(savedAppearance);

  return (
    <ThemedView style={styles.flex}>
      <BackHeader title="Preferences" />
      <View style={styles.container}>
        <ThemedText type="small" style={styles.label}>
          Appearance
        </ThemedText>
        <View style={styles.options} accessibilityRole="radiogroup">
          {OPTIONS.map((o) => {
            const selected = choice === o.value;
            return (
              <Pressable
                key={o.value}
                onPress={() => {
                  setAppearance(o.value);
                  setChoice(o.value);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={o.label}
                style={styles.option}>
                <View style={[styles.frame, { borderColor: selected ? theme.text : 'transparent' }]}>
                  {o.value === 'auto' ? (
                    <View style={styles.split}>
                      <View style={[styles.flex, { backgroundColor: light.bg }]} />
                      <View style={[styles.flex, { backgroundColor: dark.bg }]} />
                    </View>
                  ) : (
                    <Preview t={o.value === 'light' ? light : dark} />
                  )}
                </View>
                <ThemedText type="small" style={{ opacity: 1, fontWeight: selected ? '600' : '400' }}>
                  {o.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 10, padding: 20 },
  label: { textTransform: 'uppercase', letterSpacing: 1, fontSize: 12 },
  options: { flexDirection: 'row', gap: 12 },
  option: { flex: 1, alignItems: 'center', gap: 8 },
  // Big tiles (design p.93): about as tall as they are wide.
  frame: { width: '100%', aspectRatio: 0.95, borderWidth: 2.5, borderRadius: 22, padding: 3 },
  split: { flex: 1, flexDirection: 'row', borderRadius: 18, overflow: 'hidden' },
  preview: { flex: 1, borderRadius: 18, padding: 14, gap: 9, justifyContent: 'center' },
  bar: { height: 9, borderRadius: 5 },
  chip: { width: 44, height: 18, borderRadius: 9, marginTop: 2 },
});
