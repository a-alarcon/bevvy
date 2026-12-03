import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { BackHeader } from '@/components/back-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useProfile } from '@/hooks/use-profile';
import { savedAppearance } from '@/lib/appearance';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

const APPEARANCE_LABEL = { auto: 'System', light: 'Light', dark: 'Dark' };

// shortcut: Account settings, Notifications and Help rows come with plan steps 21 and 24.
export default function SettingsScreen() {
  const theme = useTheme();
  const { profile } = useProfile();
  const name = profile?.display_name || profile?.username || '';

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
          <ThemedText type="small">{APPEARANCE_LABEL[savedAppearance()]} ›</ThemedText>
        </Pressable>

        <Pressable onPress={logOut} accessibilityRole="button" style={[styles.card, { backgroundColor: theme.card }]}>
          <ThemedText style={{ color: theme.error }}>Log out</ThemedText>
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
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16 },
  version: { textAlign: 'center', fontSize: 12 },
});
