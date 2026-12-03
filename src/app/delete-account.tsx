import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Pressable } from '@/components/pressable';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

/** "Delete your account?" (design p.48). Type DELETE, then the delete-account Edge Function removes everything. */
export default function DeleteAccountScreen() {
  const theme = useTheme();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = typed.trim() === 'DELETE';

  async function remove() {
    setBusy(true);
    setError(null);
    const { error } = await supabase.functions.invoke('delete-account', { method: 'POST' });
    if (error) {
      setBusy(false);
      setError(`Your account was not deleted. ${error.message}`);
      return;
    }
    // The account is gone; clear the session on this phone and the app returns to sign-in.
    await supabase.auth.signOut({ scope: 'local' });
  }

  return (
    <ThemedView style={styles.flex}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <ThemedText style={styles.title}>Delete your account?</ThemedText>
          <ThemedText style={styles.center}>
            This permanently removes your sips, photos, lists, stamps and passport. This can&apos;t be undone.
          </ThemedText>
          <ThemedText type="small" style={styles.center}>
            Type DELETE to confirm.
          </ThemedText>
          <TextInput
            style={[styles.input, { color: theme.text }]}
            value={typed}
            onChangeText={setTyped}
            placeholder="DELETE"
            placeholderTextColor={theme.text + '44'}
            autoCapitalize="characters"
            autoCorrect={false}
            accessibilityLabel="Type DELETE to confirm"
          />
          {error && (
            <ThemedText type="small" style={{ color: theme.error, opacity: 1 }} accessibilityRole="alert">
              {error}
            </ThemedText>
          )}
          <View style={styles.gap}>
            <Pressable
              onPress={remove}
              disabled={!ready || busy}
              accessibilityRole="button"
              accessibilityState={{ disabled: !ready || busy }}
              style={[styles.button, { backgroundColor: theme.error, opacity: ready && !busy ? 1 : 0.4 }]}>
              <ThemedText style={{ color: theme.onDrink, fontWeight: '700' }}>{busy ? 'Deleting…' : 'Delete account'}</ThemedText>
            </Pressable>
            <Pressable onPress={() => router.back()} disabled={busy} accessibilityRole="button" style={styles.cancel}>
              <ThemedText style={{ fontWeight: '600' }}>Cancel</ThemedText>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 14, padding: 24, paddingTop: 40 },
  title: { fontFamily: fonts.serif, fontSize: 28, lineHeight: 34, fontWeight: '700', textAlign: 'center' },
  center: { textAlign: 'center' },
  input: {
    fontFamily: fonts.sans,
    fontSize: 20,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    textAlign: 'center',
    letterSpacing: 4,
  },
  gap: { gap: 6, marginTop: 6 },
  button: { minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  cancel: { alignItems: 'center', padding: 14 },
});
