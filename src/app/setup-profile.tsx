import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable } from '@/components/pressable';
import { SetupProgress } from '@/components/setup-progress';
import { ThemedText } from '@/components/themed-text';
import { cleanUsername, UsernameField, useUsernameStatus } from '@/components/username-field';
import { ThemedView } from '@/components/themed-view';
import { refreshProfile, useProfile } from '@/hooks/use-profile';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

// shortcut: no profile photo yet (needs profile photos in Storage).
export default function SetupProfileScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { userId } = useProfile();
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { valid, taken } = useUsernameStatus(username, userId);

  // Suggest a username from the email address.
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const suggestion = cleanUsername(data.session?.user.email?.split('@')[0] ?? '');
      setUsername((current) => current || suggestion);
    });
  }, []);

  async function save() {
    if (!userId) return;
    setBusy(true);
    setError(null);
    const { error } = await supabase
      .from('profiles')
      .update({ username, display_name: name.trim() || null })
      .eq('id', userId);
    if (error) {
      setBusy(false);
      setError(error.code === '23505' ? 'That username was just taken. Try another.' : error.message);
      return;
    }
    await refreshProfile(); // the root layout then swaps this screen for the tabs
  }

  const input = [styles.input, { backgroundColor: theme.paper, color: theme.text }];
  const canSave = valid && taken === false && !busy;

  return (
    <ThemedView style={styles.flex}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.container, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24 }]}
          keyboardShouldPersistTaps="handled">
          <SetupProgress step={1} />
          <ThemedText type="title">Set up your profile</ThemedText>
          <ThemedText type="small">This is how friends will find you.</ThemedText>

          <View style={[styles.avatar, { backgroundColor: theme.pink }]} accessible={false}>
            <ThemedText style={[styles.initial, { color: theme.onPrimary }]}>
              {(name.trim() || username || '?')[0].toUpperCase()}
            </ThemedText>
          </View>

          <TextInput
            style={input}
            value={name}
            onChangeText={setName}
            placeholder="Your name"
            placeholderTextColor={theme.text + '66'}
            maxLength={50}
            textContentType="name"
            accessibilityLabel="Name"
          />
          <UsernameField value={username} onChange={setUsername} valid={valid} taken={taken} />
          <ThemedText type="small">You can change these later.</ThemedText>

          {error && (
            <ThemedText type="small" style={{ color: theme.error, opacity: 1 }} accessibilityRole="alert">
              {error}
            </ThemedText>
          )}

          <View style={styles.flex} />
          <Pressable
            onPress={save}
            disabled={!canSave}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canSave, busy }}
            style={[styles.button, { backgroundColor: theme.primary, opacity: canSave ? 1 : 0.5 }]}>
            {busy ? (
              <ActivityIndicator color={theme.onPrimary} />
            ) : (
              <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>Continue</ThemedText>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flexGrow: 1, gap: 14, padding: 20 },
  avatar: {
    alignSelf: 'center',
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 12,
  },
  initial: { fontFamily: fonts.serif, fontSize: 40, lineHeight: 48, fontWeight: '600' },
  input: { fontFamily: fonts.sans, fontSize: 17, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14 },
  button: { minHeight: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
});
