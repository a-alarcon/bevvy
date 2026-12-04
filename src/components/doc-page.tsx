import { ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/back-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { LEGAL_UPDATED, type DocSection } from '@/lib/legal';
import { fonts } from '@/theme';

/** A page of headed paragraphs, for Terms and Privacy. */
export function DocPage({ title, sections }: { title: string; sections: DocSection[] }) {
  const insets = useSafeAreaInsets();
  return (
    <ThemedView style={styles.flex}>
      <BackHeader title={title} />
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 40 }]}>
        <ThemedText type="small">Last updated {LEGAL_UPDATED}</ThemedText>
        {sections.map((s) => (
          <ThemedText key={s.heading} style={styles.section}>
            <ThemedText style={styles.heading} accessibilityRole="header">
              {s.heading}
              {'\n'}
            </ThemedText>
            {s.body}
          </ThemedText>
        ))}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 18, padding: 20, paddingTop: 4 },
  section: { lineHeight: 23 },
  heading: { fontFamily: fonts.serif, fontSize: 18, fontWeight: '600', lineHeight: 30 },
});
