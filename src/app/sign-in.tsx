import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable } from '@/components/pressable';
import { SetupProgress } from '@/components/setup-progress';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

// Matches Supabase's "Email OTP Length" (Authentication > Providers > Email). Change both together.
const CODE_LENGTH = 8;
// Supabase lets you ask for a new code once a minute.
const RESEND_SECONDS = 60;

export default function SignInScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  // The welcome screen (design p.3) comes first; 'new' = Get started, 'back' = Log in.
  const [started, setStarted] = useState<'new' | 'back' | null>(null);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(0); // seconds until you can ask for another code
  const codeInput = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function sendCode() {
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim() });
    setBusy(false);
    if (error) setError(error.message);
    else {
      setCodeSent(true);
      setWait(RESEND_SECONDS);
    }
  }

  async function verifyCode() {
    setBusy(true);
    setError(null);
    // On success, onAuthStateChange updates the session and the root layout swaps to the tabs.
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code, type: 'email' });
    setBusy(false);
    if (error) setError(error.message);
  }

  const canSubmit = !busy && (codeSent ? code.length === CODE_LENGTH : email.includes('@'));

  if (!started) {
    // Email codes sign you in or up, so both buttons lead to the same form.
    const dots: [string, number, number, number][] = [
      [theme.drink.matcha, 58, 6, 18],
      [theme.drink.ube, 40, 75, 12],
      [theme.pink, 84, -8, 38],
      [theme.drink.coffee, 74, 82, 31], // the orange one (design p.3)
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
            onPress={() => setStarted('new')}
            accessibilityRole="button"
            style={[styles.button, { backgroundColor: theme.primary }]}>
            <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>Get started</ThemedText>
          </Pressable>
          <Pressable onPress={() => setStarted('back')} accessibilityRole="button" style={styles.link}>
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

  // One box per digit; a hidden field underneath takes the typing and autofill.
  const mm = `${Math.floor(wait / 60)}:${String(wait % 60).padStart(2, '0')}`;

  return (
    <ThemedView style={styles.flex}>
      <ScrollView
        contentContainerStyle={[styles.container, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}
        keyboardShouldPersistTaps="handled">
        <SetupProgress
          step={0}
          onBack={() => {
            setError(null);
            if (codeSent) {
              setCodeSent(false);
              setCode('');
            } else setStarted(null);
          }}
        />
        <ThemedText style={styles.title}>
          {codeSent ? 'Check your email' : started === 'back' ? 'Welcome back' : 'Create your account'}
        </ThemedText>
        <ThemedText type="small" style={styles.subtitle}>
          {codeSent ? `We sent a code to ${email.trim()}.` : 'Save your sips and stamps across devices.'}
        </ThemedText>

        {codeSent ? (
          <>
            <Pressable onPress={() => codeInput.current?.focus()} accessible={false} style={styles.boxes}>
              {Array.from({ length: CODE_LENGTH }, (_, i) => (
                <View
                  key={i}
                  style={[styles.box, { backgroundColor: theme.paper, borderColor: i === code.length ? theme.primary : 'transparent' }]}>
                  <ThemedText style={styles.digit}>{code[i] ?? ''}</ThemedText>
                </View>
              ))}
              <TextInput
                ref={codeInput}
                key="code"
                style={styles.hiddenInput}
                value={code}
                onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, CODE_LENGTH))}
                keyboardType="number-pad"
                textContentType="oneTimeCode"
                autoComplete="one-time-code"
                maxLength={CODE_LENGTH}
                caretHidden
                autoFocus
                accessibilityLabel="Sign-in code"
              />
            </Pressable>
            <View style={styles.resend}>
              {wait > 0 ? (
                <ThemedText type="small">Resend code in {mm}</ThemedText>
              ) : (
                <Pressable onPress={sendCode} disabled={busy} accessibilityRole="button" hitSlop={8}>
                  <ThemedText type="small" style={{ opacity: 1, color: theme.star, fontWeight: '600' }}>
                    Resend code
                  </ThemedText>
                </Pressable>
              )}
              <Pressable
                onPress={() => {
                  setCodeSent(false);
                  setCode('');
                  setError(null);
                }}
                accessibilityRole="button"
                hitSlop={8}>
                <ThemedText type="small" style={{ opacity: 1, color: theme.star, fontWeight: '600' }}>
                  Use a different email
                </ThemedText>
              </Pressable>
            </View>
          </>
        ) : (
          <TextInput
            key="email"
            style={[styles.input, { backgroundColor: theme.paper, color: theme.text }]}
            value={email}
            onChangeText={setEmail}
            placeholder="you@email.com"
            placeholderTextColor={theme.text + '66'}
            keyboardType="email-address"
            textContentType="emailAddress"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus
            onSubmitEditing={() => canSubmit && sendCode()}
            accessibilityLabel="Email"
          />
        )}

        {error && (
          <ThemedText type="small" style={{ color: theme.error, opacity: 1 }} accessibilityRole="alert">
            {error}
          </ThemedText>
        )}

        {codeSent && <View style={styles.flex} />}
        <Pressable
          onPress={codeSent ? verifyCode : sendCode}
          disabled={!canSubmit}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSubmit, busy }}
          style={[styles.button, { backgroundColor: theme.primary, opacity: canSubmit ? 1 : 0.5 }]}>
          {busy ? (
            <ActivityIndicator color={theme.onPrimary} />
          ) : (
            <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>{codeSent ? 'Verify' : 'Continue with email'}</ThemedText>
          )}
        </Pressable>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flexGrow: 1, gap: 16, paddingHorizontal: 20 },
  title: { fontFamily: fonts.serif, fontSize: 32, lineHeight: 38, fontWeight: '700' },
  subtitle: { marginTop: -10 },
  boxes: { flexDirection: 'row', gap: 6, marginTop: 8 },
  box: { flex: 1, maxWidth: 56, aspectRatio: 0.9, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  digit: { fontSize: 24, lineHeight: 30, fontWeight: '700' },
  // Covers the boxes so a tap anywhere on them opens the keyboard, but draws nothing.
  hiddenInput: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.02, color: 'transparent' },
  resend: { gap: 6 },
  input: { fontFamily: fonts.sans, fontSize: 17, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14 },
  button: { minHeight: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  link: { alignSelf: 'center', padding: 8 },
  dot: { position: 'absolute' },
  welcome: { alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 },
  logo: { fontFamily: fonts.serif, fontSize: 88, lineHeight: 100, fontWeight: '700' },
  tagline: { fontSize: 20, fontWeight: '500' },
  centerText: { textAlign: 'center' },
  welcomeButtons: { gap: 8, paddingHorizontal: 20 },
});
