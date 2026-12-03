import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { ChipRow } from '@/components/chip-row';
import { Pressable } from '@/components/pressable';
import { FieldLabel } from '@/components/field-label';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

// Values match the checks in 20261210000000_safety.sql.
const REASONS = [
  { value: 'spam', label: 'Spam' },
  { value: 'harassment', label: 'Harassment' },
  { value: 'inappropriate', label: 'Inappropriate' },
  { value: 'fake', label: 'Fake or misleading' },
  { value: 'other', label: 'Something else' },
] as const;
type Reason = (typeof REASONS)[number]['value'];
const WHAT = { user: 'account', sip: 'sip', comment: 'comment' } as const;

/** Report a person, sip or comment. Reports are reviewed in the Supabase dashboard for now. */
export default function ReportScreen() {
  const { type, id, name } = useLocalSearchParams<{ type: keyof typeof WHAT; id: string; name?: string }>();
  const theme = useTheme();
  const [reason, setReason] = useState<Reason | null>(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    if (!reason) return setError('Pick a reason.');
    setBusy(true);
    setError(null);
    const { error } = await supabase.from('reports').insert({ target_type: type, target_id: id, reason, details: details.trim() || null });
    setBusy(false);
    if (error) setError(error.message);
    else setSent(true);
  }

  return (
    <ThemedView style={styles.flex}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <ThemedText style={styles.title}>{sent ? 'Thanks for telling us' : `Report ${WHAT[type] ?? 'this'}`}</ThemedText>
            <Pressable onPress={() => router.back()} accessibilityRole="button" hitSlop={10}>
              <ThemedText style={{ color: theme.star, fontWeight: '600' }}>{sent ? 'Done' : 'Cancel'}</ThemedText>
            </Pressable>
          </View>

          {sent ? (
            <ThemedText>We&apos;ll look into it. They won&apos;t know who reported them.</ThemedText>
          ) : (
            <>
              {name && <ThemedText type="small">{name}</ThemedText>}
              <ChipRow label="What's wrong?" options={REASONS} value={reason} onChange={setReason} />
              <FieldLabel>Anything else? · optional</FieldLabel>
              <TextInput
                style={[styles.input, styles.area, { color: theme.text }]}
                value={details}
                onChangeText={setDetails}
                placeholder="What happened"
                placeholderTextColor={theme.text + '66'}
                multiline
                maxLength={1000}
              />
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
                <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>{busy ? 'Sending…' : 'Send report'}</ThemedText>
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
  area: { minHeight: 110, textAlignVertical: 'top' },
  button: { minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
});
