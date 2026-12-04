import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/back-header';
import { Chevron } from '@/components/chevron';
import { Pressable } from '@/components/pressable';
import { SettingsGroup, SettingsRow } from '@/components/settings-rows';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';

const FAQ = [
  {
    q: 'How do passport stamps work?',
    a: 'The first sip you log at a cafe stamps your passport. Logging at an event adds its sticker. Open them from Profile › Visits.',
  },
  {
    q: 'Who can see my sips?',
    a: 'Public sips are for everyone, Mutuals only for people you follow who follow you back, and Only me just for you. Pick a default in Account settings.',
  },
  {
    q: 'What is the difference between tagging and cross-posting?',
    a: 'Tagging names a friend on your sip. Cross-posting asks them to share it: once they accept, it shows on their profile too.',
  },
  {
    q: 'How are ratings worked out?',
    a: 'A cafe’s rating is the average taste of the sips you can see there. A cafe joins a drink’s ranking once it has 3 sips of it.',
  },
  { q: 'A cafe is missing. Can I add it?', a: 'Search for it in Explore, then tap “Suggest a new spot”. We check suggestions by hand.' },
];

/** Help (design p.94): get in touch, and answers to common questions. */
// shortcut: no Contact us or Rate Bevvy rows until there's a contact address and a store listing.
export default function HelpScreen() {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState<number | null>(null);

  return (
    <ThemedView style={styles.flex}>
      <BackHeader title="Help" />
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 40 }]}>
        <SettingsGroup label="Get in touch">
          <SettingsRow
            icon={{ ios: 'ladybug', android: 'bug_report' }}
            label="Report a bug"
            sub="Something broken? Tell us what happened"
            onPress={() => router.push('/bug-report')}
          />
          <SettingsRow
            icon={{ ios: 'lightbulb', android: 'lightbulb' }}
            label="Suggest a feature"
            onPress={() => router.push({ pathname: '/bug-report', params: { idea: '1' } })}
          />
        </SettingsGroup>

        <SettingsGroup label="FAQ">
          {FAQ.map((f, i) => (
            <Pressable
              key={f.q}
              onPress={() => setOpen(open === i ? null : i)}
              accessibilityRole="button"
              accessibilityState={{ expanded: open === i }}
              style={styles.faq}>
              <View style={styles.question}>
                <ThemedText style={[styles.flex, { fontWeight: '600' }]}>{f.q}</ThemedText>
                <View style={{ transform: [{ rotate: open === i ? '90deg' : '0deg' }] }}>
                  <Chevron />
                </View>
              </View>
              {open === i && <ThemedText type="small">{f.a}</ThemedText>}
            </Pressable>
          ))}
        </SettingsGroup>

        <SettingsGroup label="About">
          <SettingsRow icon={{ ios: 'doc.text', android: 'description' }} label="Terms of use" onPress={() => router.push('/terms')} />
          <SettingsRow
            icon={{ ios: 'hand.raised', android: 'privacy_tip' }}
            label="Privacy policy"
            onPress={() => router.push('/privacy')}
          />
          <SettingsRow icon={{ ios: 'curlybraces', android: 'code' }} label="Licenses" onPress={() => router.push('/licenses')} />
        </SettingsGroup>

        <ThemedText type="small" style={styles.version}>
          Bevvy {Constants.expoConfig?.version}
        </ThemedText>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 18, padding: 20, paddingTop: 4 },
  faq: { paddingVertical: 14, gap: 6 },
  question: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  version: { textAlign: 'center', fontSize: 12 },
});
