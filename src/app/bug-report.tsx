import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';

import { ChipRow } from '@/components/chip-row';
import { Pressable } from '@/components/pressable';
import { FieldLabel } from '@/components/field-label';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

// Values match the checks in 20261210000000_safety.sql.
const KINDS = [
  { value: 'crash', label: 'Crash' },
  { value: 'looks_wrong', label: 'Something looks wrong' },
  { value: 'wrong_info', label: 'Wrong cafe info' },
  { value: 'other', label: 'Other' },
] as const;
type Kind = (typeof KINDS)[number]['value'];

/** Report a bug (design p.95), or with ?idea=1 Suggest a feature (Help page). Read in the Supabase dashboard (bug_reports) for now. */
// shortcut: no screenshot upload; ideas are stored as kind 'other' with a "[Feature idea]" prefix rather than a kind of their own.
export default function BugReportScreen() {
  const theme = useTheme();
  const idea = !!useLocalSearchParams<{ idea?: string }>().idea;
  const [kind, setKind] = useState<Kind | null>(idea ? 'other' : null);
  const [details, setDetails] = useState('');
  const [withDevice, setWithDevice] = useState(true);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // App version and phone model only, nothing personal.
  const device = `Bevvy ${Constants.expoConfig?.version ?? '?'} · ${Device.modelName ?? Platform.OS} · ${Device.osName ?? Platform.OS} ${Device.osVersion ?? Platform.Version}`;

  async function send() {
    if (!kind) return setError('Pick what kind of problem it is.');
    if (!details.trim()) return setError(idea ? 'Tell us your idea.' : 'Tell us what happened.');
    setBusy(true);
    setError(null);
    const text = (idea ? '[Feature idea] ' : '') + details.trim();
    const { error } = await supabase.from('bug_reports').insert({ kind, details: text, device: withDevice ? device : null });
    setBusy(false);
    if (error) setError(error.message);
    else setSent(true);
  }

  return (
    <ThemedView style={styles.flex}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <ThemedText style={styles.title}>{sent ? 'Thanks!' : idea ? 'Suggest a feature' : 'Report a bug'}</ThemedText>
            <Pressable onPress={() => router.back()} accessibilityRole="button" hitSlop={10}>
              <ThemedText style={{ color: theme.star, fontWeight: '600' }}>{sent ? 'Done' : 'Cancel'}</ThemedText>
            </Pressable>
          </View>

          {sent ? (
            <ThemedText>{idea ? 'Got it. We read every idea.' : 'Got it. We’ll look into it.'}</ThemedText>
          ) : (
            <>
              <ThemedText type="small">
                {idea ? 'What would make Bevvy better for you?' : 'Tell us what went wrong and we will look into it.'}
              </ThemedText>
              {!idea && <ChipRow label="What kind of problem?" options={KINDS} value={kind} onChange={setKind} />}
              <FieldLabel>{idea ? 'Your idea' : 'What happened?'}</FieldLabel>
              <TextInput
                style={[styles.input, styles.area, { color: theme.text }]}
                value={details}
                onChangeText={setDetails}
                placeholder={idea ? 'Let me filter cafes by…' : "The passport stamp didn't show up after I logged…"}
                placeholderTextColor={theme.text + '66'}
                multiline
                maxLength={2000}
              />
              <View style={[styles.card, { backgroundColor: theme.card }]}>
                <View style={styles.flex}>
                  <ThemedText style={{ fontWeight: '600' }}>Include device info</ThemedText>
                  <ThemedText type="small">App version and phone model. No personal data.</ThemedText>
                </View>
                <Switch
                  value={withDevice}
                  onValueChange={setWithDevice}
                  trackColor={{ true: theme.drink.matcha }}
                  accessibilityLabel="Include device info"
                />
              </View>
              {error && (
                <ThemedText type="small" style={{ color: theme.error, opacity: 1 }} accessibilityRole="alert">
                  {error}
                </ThemedText>
              )}
              <Pressable
                onPress={send}
                disabled={busy}
                accessibilityRole="button"
                style={[styles.button, { backgroundColor: theme.primary, opacity: busy ? 0.6 : 1 }]}>
                <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>
                  {busy ? 'Sending…' : idea ? 'Send idea' : 'Send report'}
                </ThemedText>
              </Pressable>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 14, padding: 20, paddingTop: 24 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { flex: 1, fontFamily: fonts.serif, fontSize: 24, lineHeight: 30, fontWeight: '700' },
  input: { fontFamily: fonts.sans, fontSize: 17, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14 },
  area: { minHeight: 130, textAlignVertical: 'top' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16 },
  button: { minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
});
