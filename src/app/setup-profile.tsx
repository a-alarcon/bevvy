import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { refreshProfile, useProfile } from '@/hooks/use-profile';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

// Same rule as the profiles.username check in supabase/migrations.
const USERNAME = /^[a-z0-9_]{3,20}$/;
const cleanUsername = (s: string) => s.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20);

// shortcut: no profile photo yet (needs Storage, plan step 9) and no onboarding progress bar (plan step 22).
export default function SetupProfileScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { userId } = useProfile();
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [taken, setTaken] = useState<boolean | null>(null); // null = not checked yet
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const valid = USERNAME.test(username);

  // Suggest a username from the email address.
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const suggestion = cleanUsername(data.session?.user.email?.split('@')[0] ?? '');
      setUsername((current) => current || suggestion);
    });
  }, []);

  // Live "Available" check while typing; the database's unique rule is still the real check on save.
  useEffect(() => {
    if (!valid || !userId) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const { data } = await supabase.from('profiles').select('id').eq('username', username).neq('id', userId).maybeSingle();
      if (!cancelled) setTaken(!!data);
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username, valid, userId]);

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
      if (error.code === '23505') setTaken(true);
      else setError(error.message);
      return;
    }
    await refreshProfile(); // the root layout then swaps this screen for the tabs
  }

  const input = [styles.input, { backgroundColor: theme.paper, color: theme.text, borderColor: theme.text + '33' }];
  const canSave = valid && taken === false && !busy;
  const status = !username
    ? null
    : !valid
      ? { text: '3–20 letters, numbers or _', color: theme.text }
      : taken === true
        ? { text: 'Taken', color: theme.error }
        : taken === false
          ? { text: '✓ Available', color: theme.drink.matcha }
          : null;

  return (
    <ThemedView style={styles.flex}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.container, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}
          keyboardShouldPersistTaps="handled">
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
          <View style={[input, styles.row]}>
            <ThemedText style={{ opacity: 0.5 }}>@</ThemedText>
            <TextInput
              style={[styles.flex, styles.bare, { color: theme.text }]}
              value={username}
              onChangeText={(t) => {
                setUsername(cleanUsername(t));
                setTaken(null);
              }}
              placeholder="username"
              placeholderTextColor={theme.text + '66'}
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="username"
              accessibilityLabel="Username"
            />
            {status && (
              <ThemedText type="small" style={{ color: status.color, opacity: 1 }} accessibilityLiveRegion="polite">
                {status.text}
              </ThemedText>
            )}
          </View>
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
  avatar: { alignSelf: 'center', width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', marginVertical: 12 },
  initial: { fontFamily: fonts.serif, fontSize: 40, lineHeight: 48, fontWeight: '600' },
  input: { fontFamily: fonts.sans, fontSize: 17, borderWidth: 1, borderRadius: 12, padding: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 0 },
  bare: { fontFamily: fonts.sans, fontSize: 17, paddingVertical: 14 },
  button: { minHeight: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
});
