import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable } from '@/components/pressable';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { UsernameField, useUsernameStatus } from '@/components/username-field';
import { refreshProfile, useProfile } from '@/hooks/use-profile';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

// Same rule as the profiles.instagram check in supabase/migrations.
const cleanInstagram = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '')
    .slice(0, 30);

// shortcut: no photo (plan step 9) and no 30-day limit on username changes.
export default function EditProfileScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { userId, profile } = useProfile();
  const [name, setName] = useState(profile?.display_name ?? '');
  const [username, setUsername] = useState(profile?.username ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [city, setCity] = useState(profile?.home_city ?? '');
  const [instagram, setInstagram] = useState(profile?.instagram ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { valid, taken } = useUsernameStatus(username, userId);

  // Your own current username counts as free, so Save works without changing it.
  const canSave = valid && taken === false && !busy;

  async function save() {
    if (!userId) return;
    setBusy(true);
    setError(null);
    const { error } = await supabase
      .from('profiles')
      .update({
        username,
        display_name: name.trim() || null,
        bio: bio.trim() || null,
        home_city: city.trim() || null,
        instagram: instagram || null,
      })
      .eq('id', userId);
    if (error) {
      setBusy(false);
      return setError(error.code === '23505' ? 'That username was just taken. Try another.' : error.message);
    }
    await refreshProfile();
    router.back();
  }

  const input = [styles.input, { backgroundColor: theme.paper, color: theme.text }];
  const label = (text: string) => (
    <ThemedText type="small" style={styles.label}>
      {text}
    </ThemedText>
  );

  return (
    <ThemedView style={styles.flex}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={8}
          style={[styles.circle, { backgroundColor: theme.card }]}>
          <ThemedText style={styles.chevron}>‹</ThemedText>
        </Pressable>
        <ThemedText style={styles.title}>Edit profile</ThemedText>
        <Pressable
          onPress={save}
          disabled={!canSave}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSave, busy }}
          style={[styles.save, { backgroundColor: theme.primary, opacity: canSave ? 1 : 0.5 }]}>
          {busy ? (
            <ActivityIndicator color={theme.onPrimary} />
          ) : (
            <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>Save</ThemedText>
          )}
        </Pressable>
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 40 }]} keyboardShouldPersistTaps="handled">
          <View style={[styles.avatar, { backgroundColor: theme.pink }]}>
            <ThemedText style={[styles.initial, { color: theme.onPrimary }]}>
              {(name.trim() || username || '?')[0].toUpperCase()}
            </ThemedText>
          </View>

          {error && (
            <ThemedText type="small" style={{ color: theme.error, opacity: 1 }} accessibilityRole="alert">
              {error}
            </ThemedText>
          )}

          {label('Display name')}
          <TextInput
            style={input}
            value={name}
            onChangeText={setName}
            maxLength={50}
            placeholder="Your name"
            placeholderTextColor={theme.text + '66'}
            accessibilityLabel="Display name"
          />

          {label('Username')}
          <UsernameField value={username} onChange={setUsername} valid={valid} taken={taken} />

          {label('Bio')}
          <TextInput
            style={[input, styles.bio]}
            value={bio}
            onChangeText={setBio}
            maxLength={160}
            multiline
            placeholder="What do you love to sip?"
            placeholderTextColor={theme.text + '66'}
            accessibilityLabel="Bio"
          />

          {label('Home city')}
          <TextInput
            style={input}
            value={city}
            onChangeText={setCity}
            maxLength={60}
            placeholder="e.g. Makati, Metro Manila"
            placeholderTextColor={theme.text + '66'}
            accessibilityLabel="Home city"
          />

          {label('Instagram')}
          <TextInput
            style={input}
            value={instagram}
            onChangeText={(t) => setInstagram(cleanInstagram(t))}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="Add your handle"
            placeholderTextColor={theme.text + '66'}
            accessibilityLabel="Instagram handle"
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 8 },
  circle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  chevron: { fontSize: 28, lineHeight: 30 },
  title: { fontFamily: fonts.serif, fontSize: 18, fontWeight: '600' },
  save: { minWidth: 70, minHeight: 40, paddingHorizontal: 16, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  container: { gap: 8, padding: 20 },
  avatar: { alignSelf: 'center', width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  initial: { fontFamily: fonts.serif, fontSize: 40, lineHeight: 48, fontWeight: '600' },
  label: { textTransform: 'uppercase', letterSpacing: 1, fontSize: 12, marginTop: 8 },
  input: { fontFamily: fonts.sans, fontSize: 17, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14 },
  bio: { minHeight: 90, textAlignVertical: 'top' },
});
