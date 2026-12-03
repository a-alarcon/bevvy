import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { Pressable } from '@/components/pressable';
import { BackHeader } from '@/components/back-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { refreshProfile, useProfile } from '@/hooks/use-profile';
import { useAppearanceChoice } from '@/lib/appearance';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

const APPEARANCE_LABEL = { auto: 'System', light: 'Light', dark: 'Dark' };
// Values match the check in 20261205000000_profile_hidden_sections.sql.
const SECTIONS = [
  { value: 'taste', label: 'Your taste' },
  { value: 'favorites', label: 'Favorites' },
  { value: 'recent_visits', label: 'Recent visits' },
];

// shortcut: Account settings, Notifications and Help rows come with plan steps 21 and 24.
export default function SettingsScreen() {
  const appearance = useAppearanceChoice();
  const theme = useTheme();
  const { profile } = useProfile();
  const name = profile?.display_name || profile?.username || '';
  const [hidden, setHidden] = useState<string[]>(profile?.hidden_sections ?? []);

  async function toggle(section: string, show: boolean) {
    if (!profile) return;
    const before = hidden;
    const next = show ? hidden.filter((s) => s !== section) : [...hidden, section];
    setHidden(next);
    const { error } = await supabase.from('profiles').update({ hidden_sections: next }).eq('id', profile.id);
    if (error) {
      setHidden(before);
      Alert.alert('Could not save', error.message);
      return;
    }
    refreshProfile();
  }

  function logOut() {
    Alert.alert('Log out?', 'You can log back in any time with your email.', [
      { text: 'Cancel', style: 'cancel' },
      // The root layout sends you to sign-in once the session is gone.
      { text: 'Log out', style: 'destructive', onPress: () => supabase.auth.signOut() },
    ]);
  }

  return (
    <ThemedView style={styles.flex}>
      <BackHeader title="Settings" />
      <ScrollView contentContainerStyle={styles.container}>
        <View style={[styles.card, styles.row, { backgroundColor: theme.card }]}>
          <View style={[styles.avatar, { backgroundColor: theme.pink }]}>
            <ThemedText style={[styles.initial, { color: theme.onPrimary }]}>{(name || '?')[0].toUpperCase()}</ThemedText>
          </View>
          <View style={styles.flex}>
            <ThemedText style={{ fontWeight: '600' }}>{name}</ThemedText>
            {profile?.username && <ThemedText type="small">@{profile.username}</ThemedText>}
          </View>
          <Pressable
            onPress={() => router.push('/edit-profile')}
            accessibilityRole="button"
            style={[styles.pill, { backgroundColor: theme.bg }]}>
            <ThemedText type="small" style={{ opacity: 1, fontWeight: '600' }}>
              Edit profile
            </ThemedText>
          </Pressable>
        </View>

        <Pressable
          onPress={() => router.push('/preferences')}
          accessibilityRole="button"
          style={[styles.card, styles.row, { backgroundColor: theme.card }]}>
          <ThemedText style={styles.flex}>Preferences</ThemedText>
          <ThemedText type="small">{APPEARANCE_LABEL[appearance]} ›</ThemedText>
        </Pressable>

        <View style={[styles.card, { backgroundColor: theme.card, paddingVertical: 6 }]}>
          <ThemedText type="small" style={styles.label}>
            Show on your profile
          </ThemedText>
          {SECTIONS.map((s) => (
            <View key={s.value} style={[styles.row, styles.switchRow]}>
              <ThemedText style={styles.flex}>{s.label}</ThemedText>
              <Switch
                value={!hidden.includes(s.value)}
                onValueChange={(show) => toggle(s.value, show)}
                trackColor={{ true: theme.drink.matcha }}
                accessibilityLabel={`Show ${s.label} on your profile`}
              />
            </View>
          ))}
          <ThemedText type="small" style={{ paddingBottom: 8 }}>
            Hidden sections disappear from your profile for everyone, you included.
          </ThemedText>
        </View>

        <View style={[styles.card, { backgroundColor: theme.card, paddingVertical: 6 }]}>
          {[
            { label: 'Blocked accounts', href: '/blocked' as const },
            { label: 'Report a bug', href: '/bug-report' as const },
          ].map((r) => (
            <Pressable key={r.href} onPress={() => router.push(r.href)} accessibilityRole="button" style={[styles.row, styles.switchRow]}>
              <ThemedText style={styles.flex}>{r.label}</ThemedText>
              <ThemedText type="small">›</ThemedText>
            </Pressable>
          ))}
        </View>

        <Pressable onPress={logOut} accessibilityRole="button" style={[styles.card, { backgroundColor: theme.card }]}>
          <ThemedText style={{ color: theme.error }}>Log out</ThemedText>
        </Pressable>
        <Pressable onPress={() => router.push('/delete-account')} accessibilityRole="button" style={styles.deleteRow}>
          <ThemedText type="small" style={{ color: theme.error, opacity: 1 }}>
            Delete account
          </ThemedText>
        </Pressable>

        <ThemedText type="small" style={styles.version}>
          Bevvy {Constants.expoConfig?.version}
        </ThemedText>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 14, padding: 20 },
  card: { padding: 16, borderRadius: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  initial: { fontFamily: fonts.serif, fontSize: 22, lineHeight: 28, fontWeight: '600' },
  label: { textTransform: 'uppercase', letterSpacing: 1, fontSize: 12, paddingTop: 8 },
  switchRow: { minHeight: 48 },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16 },
  deleteRow: { alignSelf: 'center', padding: 8 },
  version: { textAlign: 'center', fontSize: 12 },
});
