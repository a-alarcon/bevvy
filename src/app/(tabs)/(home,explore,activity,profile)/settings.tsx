import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable } from '@/components/pressable';
import { BackHeader } from '@/components/back-header';
import { SettingsGroup, SettingsRow } from '@/components/settings-rows';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { refreshProfile, useProfile } from '@/hooks/use-profile';
import { useAppearanceChoice } from '@/lib/appearance';
import { showConfirm } from '@/components/dialogs';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme';

const APPEARANCE_LABEL = { auto: 'System', light: 'Light', dark: 'Dark' };
// Values match the check in 20261205000000_profile_hidden_sections.sql.
const SECTIONS = [
  { value: 'taste', label: 'Your taste' },
  { value: 'favorites', label: 'Favorites' },
  { value: 'recent_visits', label: 'Recent visits' },
];

// shortcut: no Notifications row until there are push notifications.
export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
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
    showConfirm({
      title: 'Log out?',
      message: 'You can log back in any time with your email.',
      confirmLabel: 'Log out',
      onConfirm: () => supabase.auth.signOut(), // the root layout then sends you to sign-in
    });
  }

  return (
    <ThemedView style={styles.flex}>
      <BackHeader title="Settings" />
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 40 }]}>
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

        <SettingsGroup>
          <SettingsRow
            icon={{ ios: 'person', android: 'person' }}
            label="Account settings"
            onPress={() => router.push('/account-settings')}
          />
          <SettingsRow
            icon={{ ios: 'slider.horizontal.3', android: 'tune' }}
            label="Preferences"
            value={APPEARANCE_LABEL[appearance]}
            onPress={() => router.push('/preferences')}
          />
          <SettingsRow icon={{ ios: 'questionmark.circle', android: 'help' }} label="Help" onPress={() => router.push('/help')} />
        </SettingsGroup>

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

        <SettingsGroup>
          <SettingsRow
            icon={{ ios: 'rectangle.portrait.and.arrow.right', android: 'logout' }}
            label="Log out"
            danger
            right={null}
            onPress={logOut}
          />
        </SettingsGroup>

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
  switchRow: { minHeight: 52 },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16 },
  version: { textAlign: 'center', fontSize: 12 },
});
