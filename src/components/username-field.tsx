import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

// Same rule as the profiles.username check in supabase/migrations.
const USERNAME = /^[a-z0-9_]{3,20}$/;
export const cleanUsername = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 20);

/** taken is null until checked. The database's unique rule is still the real check on save. */
export function useUsernameStatus(username: string, userId: string | null) {
  const [checked, setChecked] = useState<{ username: string; taken: boolean } | null>(null);
  const valid = USERNAME.test(username);

  useEffect(() => {
    if (!valid || !userId) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const { data } = await supabase.from('profiles').select('id').eq('username', username).neq('id', userId).maybeSingle();
      if (!cancelled) setChecked({ username, taken: !!data });
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username, valid, userId]);

  return { valid, taken: checked?.username === username ? checked.taken : null };
}

export function UsernameField({
  value,
  onChange,
  valid,
  taken,
}: {
  value: string;
  onChange: (username: string) => void;
  valid: boolean;
  taken: boolean | null;
}) {
  const theme = useTheme();
  const status = !value
    ? null
    : !valid
      ? { text: '3–20 letters, numbers or _', color: theme.text }
      : taken === true
        ? { text: 'Taken', color: theme.error }
        : taken === false
          ? { text: '✓ Available', color: theme.drink.matcha }
          : null;

  return (
    <View style={[styles.row, { backgroundColor: theme.paper, borderColor: theme.text + '33' }]}>
      <ThemedText style={{ opacity: 0.5 }}>@</ThemedText>
      <TextInput
        style={[styles.input, { color: theme.text }]}
        value={value}
        onChangeText={(t) => onChange(cleanUsername(t))}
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
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14 },
  input: { flex: 1, fontFamily: fonts.sans, fontSize: 17, paddingVertical: 14 },
});
