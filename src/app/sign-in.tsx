import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable } from '@/components/pressable';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

// Supabase's "Email OTP Length" setting can be 6-10 digits; accept any of them.
const MIN_CODE = 6;
const MAX_CODE = 10;

export default function SignInScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [started, setStarted] = useState(false); // the welcome screen (design p.3) comes first
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendCode() {
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim() });
    setBusy(false);
    if (error) setError(error.message);
    else setCodeSent(true);
  }

  async function verifyCode() {
    setBusy(true);
    setError(null);
    // On success, onAuthStateChange updates the session and the root layout swaps to the tabs.
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code, type: 'email' });
    setBusy(false);
    if (error) setError(error.message);
  }

  const input = [styles.input, { backgroundColor: theme.paper, color: theme.text, borderColor: theme.text + '33' }];
  const canSubmit = !busy && (codeSent ? code.length >= MIN_CODE : email.includes('@'));

  if (!started) {
    // Email codes sign you in or up, so both buttons lead to the same form.
    const dots: [string, number, number, number][] = [
      [theme.drink.matcha, 58, 6, 18],
      [theme.drink.ube, 40, 75, 12],
      [theme.pink, 84, -8, 38],
      [theme.drink.hojicha, 74, 82, 31],
    ];
    return (
      <ThemedView style={[styles.flex, { paddingTop: insets.top, paddingBottom: insets.bottom + 16 }]}>
        {dots.map(([color, size, left, top]) => (
          <View
            key={color}
            style={[
              styles.dot,
              { backgroundColor: color, width: size, height: size, borderRadius: size / 2, left: `${left}%`, top: `${top}%` },
            ]}
          />
        ))}
        <View style={[styles.flex, styles.welcome]}>
          <ThemedText style={[styles.logo, { color: theme.pink }]}>bevvy</ThemedText>
          <ThemedText style={styles.tagline}>Remember every sip</ThemedText>
          <ThemedText type="small" style={styles.centerText}>
            Log matcha, ube, hojicha and coffee.{'\n'}Collect stamps. Find where to sip next.
          </ThemedText>
        </View>
        <View style={styles.welcomeButtons}>
          <Pressable
            onPress={() => setStarted(true)}
            accessibilityRole="button"
            style={[styles.button, { backgroundColor: theme.primary }]}>
            <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>Get started</ThemedText>
          </Pressable>
          <Pressable onPress={() => setStarted(true)} accessibilityRole="button" style={styles.link}>
            <ThemedText type="small" style={{ opacity: 1 }}>
              I already have an account ·{' '}
              <ThemedText type="small" style={{ opacity: 1, color: theme.star, fontWeight: '600' }}>
                Log in
              </ThemedText>
            </ThemedText>
          </Pressable>
        </View>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.flex}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => setStarted(false)} accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} style={styles.back}>
          <ThemedText style={{ fontSize: 28, lineHeight: 30 }}>‹</ThemedText>
        </Pressable>
        <ThemedText type="title">Bevvy</ThemedText>
        <ThemedText type="small">
          {codeSent ? `Enter the code we sent to ${email.trim()}.` : 'Sign in or sign up with your email.'}
        </ThemedText>

        {codeSent ? (
          <TextInput
            key="code"
            style={input}
            value={code}
            onChangeText={(t) => setCode(t.replace(/\D/g, ''))}
            placeholder="123456"
            placeholderTextColor={theme.text + '66'}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            maxLength={MAX_CODE}
            autoFocus
            accessibilityLabel="Sign-in code"
          />
        ) : (
          <TextInput
            key="email"
            style={input}
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor={theme.text + '66'}
            keyboardType="email-address"
            textContentType="emailAddress"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel="Email"
          />
        )}

        {error && (
          <ThemedText type="small" style={{ color: theme.error, opacity: 1 }} accessibilityRole="alert">
            {error}
          </ThemedText>
        )}

        <Pressable
          onPress={codeSent ? verifyCode : sendCode}
          disabled={!canSubmit}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSubmit, busy }}
          style={[styles.button, { backgroundColor: theme.primary, opacity: canSubmit ? 1 : 0.5 }]}>
          {busy ? (
            <ActivityIndicator color={theme.onPrimary} />
          ) : (
            <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>{codeSent ? 'Sign in' : 'Send code'}</ThemedText>
          )}
        </Pressable>

        {codeSent && (
          <Pressable
            onPress={() => {
              setCodeSent(false);
              setCode('');
              setError(null);
            }}
            accessibilityRole="button"
            style={styles.link}>
            <ThemedText type="small">Use a different email</ThemedText>
          </Pressable>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flexGrow: 1, justifyContent: 'center', gap: 16, padding: 24 },
  input: { fontFamily: fonts.sans, fontSize: 17, borderWidth: 1, borderRadius: 12, padding: 14 },
  button: { minHeight: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  link: { alignSelf: 'center', padding: 8 },
  back: { alignSelf: 'flex-start' },
  dot: { position: 'absolute' },
  welcome: { alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 },
  logo: { fontFamily: fonts.serif, fontSize: 88, lineHeight: 100, fontWeight: '700' },
  tagline: { fontSize: 20, fontWeight: '500' },
  centerText: { textAlign: 'center' },
  welcomeButtons: { gap: 8, paddingHorizontal: 20 },
});
