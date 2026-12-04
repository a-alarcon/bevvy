import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SymbolView, type SymbolViewProps } from 'expo-symbols';

import { Chevron } from '@/components/chevron';
import { Pressable } from '@/components/pressable';
import { BackHeader } from '@/components/back-header';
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

// shortcut: Notifications and Help rows come with plan step 24.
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

  // An icon in a soft rounded square, then the label (design p.90).
  const iconRow = (icon: SymbolViewProps['name'], label: string, onPress: () => void, value?: string, danger = false) => (
    <Pressable key={label} onPress={onPress} accessibilityRole="button" style={[styles.row, styles.switchRow]}>
      <View style={[styles.icon, { backgroundColor: (danger ? theme.error : theme.text) + '14' }]}>
        <SymbolView name={icon} size={18} tintColor={danger ? theme.error : theme.text} />
      </View>
      <ThemedText style={[styles.flex, danger && { color: theme.error }]}>{label}</ThemedText>
      {value && <ThemedText type="small">{value}</ThemedText>}
      {!danger && <Chevron />}
    </Pressable>
  );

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

        <View style={[styles.card, styles.list, { backgroundColor: theme.card }]}>
          {iconRow(
            { ios: 'slider.horizontal.3', android: 'tune' },
            'Preferences',
            () => router.push('/preferences'),
            APPEARANCE_LABEL[appearance],
          )}
        </View>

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

        <View style={[styles.card, styles.list, { backgroundColor: theme.card }]}>
          {iconRow({ ios: 'shield', android: 'shield' }, 'Blocked accounts', () => router.push('/blocked'))}
          {iconRow({ ios: 'ladybug', android: 'bug_report' }, 'Report a bug', () => router.push('/bug-report'))}
        </View>

        <View style={[styles.card, styles.list, { backgroundColor: theme.card }]}>
          {iconRow({ ios: 'rectangle.portrait.and.arrow.right', android: 'logout' }, 'Log out', logOut, undefined, true)}
        </View>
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
  switchRow: { minHeight: 52 },
  list: { paddingVertical: 4 },
  icon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16 },
  deleteRow: { alignSelf: 'center', padding: 8 },
  version: { textAlign: 'center', fontSize: 12 },
});
