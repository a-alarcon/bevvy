import { File, Paths } from 'expo-file-system';
import { router, useFocusEffect } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/back-header';
import { showSheet } from '@/components/dialogs';
import { SettingsGroup, SettingsRow } from '@/components/settings-rows';
import { VISIBILITY } from '@/components/sip-form';
import { ThemedView } from '@/components/themed-view';
import { refreshProfile, useProfile } from '@/hooks/use-profile';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme';

// Your own rows in each table, for Download my data.
const MINE: [table: string, column: string][] = [
  ['sips', 'user_id'],
  ['sip_photos', 'user_id'],
  ['comments', 'user_id'],
  ['likes', 'user_id'],
  ['comment_likes', 'user_id'],
  ['follows', 'follower_id'],
  ['lists', 'user_id'],
  ['list_follows', 'user_id'],
  ['favorites', 'user_id'],
  ['bookmarks', 'user_id'],
  ['drink_bookmarks', 'user_id'],
  ['event_attendees', 'user_id'],
  ['blocks', 'blocker_id'],
  ['suggestions', 'user_id'],
  ['bug_reports', 'user_id'],
];

/** Account settings (design p.91): profile, privacy and your data. */
// shortcut: no email change, Apple/Google sign-in or "Show my sips on the map" (Bevvy has no map of people's sips yet).
export default function AccountSettingsScreen() {
  const insets = useSafeAreaInsets();
  const { userId, profile } = useProfile();
  const theme = useTheme();
  const [mapShown, setMapShown] = useState(!profile?.hidden_sections?.includes('visits_map'));

  // Hides your Visits map from other people (a hidden section, like those under "Show on your profile").
  async function toggleMap(show: boolean) {
    if (!profile) return;
    setMapShown(show);
    const rest = (profile.hidden_sections ?? []).filter((s) => s !== 'visits_map');
    const { error } = await supabase
      .from('profiles')
      .update({ hidden_sections: show ? rest : [...rest, 'visits_map'] })
      .eq('id', profile.id);
    if (error) {
      setMapShown(!show);
      return Alert.alert('Could not save', error.message);
    }
    refreshProfile();
  }
  const [email, setEmail] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? null));
  }, []);

  // Recount after coming back from Blocked people.
  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      supabase
        .from('blocks')
        .select('*', { count: 'exact', head: true })
        .eq('blocker_id', userId)
        .then(({ count }) => setBlocked(count ?? 0));
    }, [userId]),
  );

  const visibility = profile?.default_visibility ?? 'public';
  function pickVisibility() {
    showSheet(
      VISIBILITY.map((o) => ({
        label: o.value === visibility ? `✓ ${o.label}` : o.label,
        onPress: async () => {
          if (!userId) return;
          const { error } = await supabase.from('profiles').update({ default_visibility: o.value }).eq('id', userId);
          if (error) return Alert.alert('Could not save', error.message);
          refreshProfile();
        },
      })),
      'New sips start as',
    );
  }

  // Everything you've put into Bevvy as one JSON file, handed to the share sheet (Save to Files, Mail...).
  async function downloadMyData() {
    if (!userId || exporting) return;
    setExporting(true);
    try {
      const results = await Promise.all(MINE.map(([table, column]) => supabase.from(table).select('*').eq(column, userId)));
      const data: Record<string, unknown> = { exported_at: new Date().toISOString(), email, profile };
      MINE.forEach(([table], i) => {
        data[table] = results[i].error ? { error: results[i].error.message } : results[i].data;
      });
      const file = new File(Paths.cache, 'bevvy-my-data.json');
      file.create({ overwrite: true });
      file.writeSync(JSON.stringify(data, null, 2));
      await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: 'Your Bevvy data' });
    } catch (e) {
      Alert.alert('Could not export', e instanceof Error ? e.message : String(e));
    } finally {
      setExporting(false);
    }
  }

  return (
    <ThemedView style={styles.flex}>
      <BackHeader title="Account settings" />
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 40 }]}>
        <SettingsGroup label="Profile">
          <SettingsRow
            icon={{ ios: 'person', android: 'person' }}
            label="Edit profile"
            sub="Name, username, bio"
            onPress={() => router.push('/edit-profile')}
          />
          <SettingsRow icon={{ ios: 'envelope', android: 'mail' }} label="Email" value={email ?? ''} />
          <SettingsRow icon={{ ios: 'lock', android: 'lock' }} label="Sign-in methods" value="Email code" />
        </SettingsGroup>

        <SettingsGroup label="Privacy">
          <SettingsRow
            icon={{ ios: 'globe', android: 'public' }}
            label="Default sip visibility"
            value={VISIBILITY.find((o) => o.value === visibility)?.label}
            onPress={pickVisibility}
          />
          <SettingsRow
            icon={{ ios: 'map', android: 'map' }}
            label="Show my sips on the map"
            sub="Lets people see the Map tab on your Visits"
            right={
              <Switch
                value={mapShown}
                onValueChange={toggleMap}
                trackColor={{ true: theme.drink.matcha }}
                accessibilityLabel="Show my sips on the map"
              />
            }
          />
          <SettingsRow
            icon={{ ios: 'shield', android: 'shield' }}
            label="Blocked people"
            value={blocked === null ? '' : String(blocked)}
            onPress={() => router.push('/blocked')}
          />
        </SettingsGroup>

        <SettingsGroup label="Your data">
          <SettingsRow
            icon={{ ios: 'doc.text', android: 'description' }}
            label="Download my data"
            value={exporting ? 'Preparing…' : undefined}
            onPress={downloadMyData}
          />
          <SettingsRow
            icon={{ ios: 'xmark', android: 'close' }}
            label="Delete account"
            danger
            onPress={() => router.push('/delete-account')}
          />
        </SettingsGroup>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 }, container: { gap: 18, padding: 20, paddingTop: 4 } });
