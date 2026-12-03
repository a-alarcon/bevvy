import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { Pressable } from '@/components/pressable';
import { FollowButton } from '@/components/follow-button';
import { ProfileView } from '@/components/profile-view';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useProfile, type Profile } from '@/hooks/use-profile';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme';

// shortcut: no "followed by", taste, favorites, share or block menu yet (plan steps 13, 11, 20, 21).
export default function UserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { userId } = useProfile();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [following, setFollowing] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    Promise.all([
      supabase.from('profiles').select('*').eq('id', id).single(),
      supabase.from('follows').select('followee_id').eq('follower_id', userId).eq('followee_id', id).maybeSingle(),
    ]).then(([p, f]) => {
      if (cancelled) return;
      setError(p.error?.message ?? null);
      setProfile(p.data);
      setFollowing(!!f.data);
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
      topBar={back}
      action={
        <FollowButton
          targetId={profile.id}
          following={following}
          onChange={(f) => {
            setFollowing(f);
            setReloadKey((k) => k + 1);
          }}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { padding: 20, paddingTop: 60, gap: 12 },
  circle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  chevron: { fontSize: 28, lineHeight: 30 },
});
