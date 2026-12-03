import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { StyleSheet } from 'react-native';

import { Pressable } from '@/components/pressable';
import { ProfileView } from '@/components/profile-view';
import { TabHeader } from '@/components/tab-header';
import { ThemedText } from '@/components/themed-text';
import { useProfile } from '@/hooks/use-profile';
import { useTheme } from '@/theme';

// shortcut: no taste profile or favorites yet (plan steps 11 and 13).
export default function ProfileScreen() {
  const theme = useTheme();
  const { profile } = useProfile();
  if (!profile) return null; // the root layout only shows the tabs once a profile has loaded

  return (
    <ProfileView
      profile={profile}
      isMe
      topBar={
        <TabHeader
          title="Profile"
          right={
            <Pressable
              onPress={() => router.push('/settings')}
              accessibilityRole="button"
              accessibilityLabel="Settings"
              hitSlop={8}
              style={[styles.circle, { backgroundColor: theme.card }]}>
              <SymbolView name={{ ios: 'gearshape', android: 'settings' }} size={24} tintColor={theme.text} />
            </Pressable>
          }
        />
      }
      action={
        <Pressable
          onPress={() => router.push('/edit-profile')}
          accessibilityRole="button"
          style={[styles.pill, { backgroundColor: theme.card }]}>
          <ThemedText type="small" style={{ opacity: 1 }}>
            Edit profile
          </ThemedText>
        </Pressable>
      }
    />
  );
}

const styles = StyleSheet.create({
  circle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  pill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 18, marginTop: 4 },
});
