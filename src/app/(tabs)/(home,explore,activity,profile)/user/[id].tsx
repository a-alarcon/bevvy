import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/pressable';
import { FollowButton } from '@/components/follow-button';
import { ProfileView } from '@/components/profile-view';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useProfile, type Profile } from '@/hooks/use-profile';
import { confirmBlock, openReport, unblock } from '@/lib/safety';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme';

// shortcut: no "followed by" line on someone else's profile.
export default function UserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { userId } = useProfile();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [following, setFollowing] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    Promise.all([
      supabase.from('profiles').select('*').eq('id', id).single(),
      supabase.from('follows').select('followee_id').eq('follower_id', userId).eq('followee_id', id).maybeSingle(),
      supabase.from('blocks').select('blocked_id').eq('blocked_id', id).maybeSingle(),
    ]).then(([p, f, b]) => {
      if (cancelled) return;
      setError(p.error?.message ?? null);
      setProfile(p.data);
      setFollowing(!!f.data);
      setBlocked(!!b.data);
    });
    return () => {
      cancelled = true;
    };
  }, [id, userId]);

  const back = (
    <Pressable
      onPress={() => router.back()}
      accessibilityRole="button"
      accessibilityLabel="Back"
      hitSlop={8}
      style={[styles.circle, { backgroundColor: theme.card }]}>
      <ThemedText style={styles.chevron}>‹</ThemedText>
    </Pressable>
  );

  const name = profile?.display_name || profile?.username || 'this person';
  function menu() {
    if (!profile) return;
    Alert.alert(name, undefined, [
      blocked
        ? { text: `Unblock ${name}`, onPress: async () => (await unblock(profile.id)) && setBlocked(false) }
        : {
            text: `Block ${name}`,
            style: 'destructive',
            onPress: () => confirmBlock(profile.id, name, () => (setBlocked(true), setFollowing(false))),
          },
      { text: 'Report', onPress: () => openReport('user', profile.id, name) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  if (!profile) {
    return (
      <ThemedView style={[styles.flex, styles.pad]}>
        {back}
        {error && <ThemedText type="small">{error}</ThemedText>}
      </ThemedView>
    );
  }

  return (
    <ProfileView
      key={reloadKey} // remount after a follow change so the follower count reloads
      profile={profile}
      isMe={profile.id === userId}
      topBar={
        profile.id === userId ? (
          back
        ) : (
          <View style={styles.bar}>
            {back}
            <Pressable
              onPress={menu}
              accessibilityRole="button"
              accessibilityLabel="More options"
              hitSlop={8}
              style={[styles.circle, { backgroundColor: theme.card }]}>
              <ThemedText style={styles.dots}>•••</ThemedText>
            </Pressable>
          </View>
        )
      }
      action={
        blocked ? (
          <ThemedText type="small">You blocked {name}. Unblock from the ••• menu.</ThemedText>
        ) : (
          <FollowButton
            targetId={profile.id}
            following={following}
            onChange={(f) => {
              setFollowing(f);
              setReloadKey((k) => k + 1);
            }}
          />
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { padding: 20, paddingTop: 60, gap: 12 },
  circle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  chevron: { fontSize: 28, lineHeight: 30 },
  bar: { flexDirection: 'row', justifyContent: 'space-between' },
  dots: { fontSize: 14, letterSpacing: 1 },
});
