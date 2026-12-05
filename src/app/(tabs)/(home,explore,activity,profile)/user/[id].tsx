import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Share, StyleSheet, View } from 'react-native';

import { Chevron } from '@/components/chevron';
import { Pressable } from '@/components/pressable';
import { FollowButton } from '@/components/follow-button';
import { ProfileView } from '@/components/profile-view';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useProfile, type Profile } from '@/hooks/use-profile';
import { showSheet } from '@/components/dialogs';
import { SkeletonPage } from '@/components/skeleton';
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
  const [muted, setMuted] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    Promise.all([
      supabase.from('profiles').select('*').eq('id', id).single(),
      supabase.from('follows').select('followee_id').eq('follower_id', userId).eq('followee_id', id).maybeSingle(),
      supabase.from('blocks').select('blocked_id').eq('blocked_id', id).maybeSingle(),
      supabase.from('mutes').select('muted_id').eq('muted_id', id).maybeSingle(),
    ]).then(([p, f, b, m]) => {
      if (cancelled) return;
      setError(p.error?.message ?? null);
      setProfile(p.data);
      setFollowing(!!f.data);
      setBlocked(!!b.data);
      setMuted(!!m.data);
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
      <Chevron back />
    </Pressable>
  );

  const name = profile?.display_name || profile?.username || 'this person';
  // Mute (design p.89): their sips leave your Home feeds; you still follow them, and they aren't told.
  async function toggleMute() {
    if (!profile) return;
    const next = !muted;
    setMuted(next);
    const { error } = next
      ? await supabase.from('mutes').insert({ muted_id: profile.id })
      : await supabase.from('mutes').delete().eq('muted_id', profile.id);
    if (error && error.code !== '23505') {
      setMuted(!next);
      Alert.alert('Could not save', error.message);
    }
  }

  function menu() {
    if (!profile) return;
    showSheet([
      {
        label: 'Share profile',
        onPress: () => Share.share({ message: `${name}${profile.username ? ` (@${profile.username})` : ''} on Bevvy` }),
      },
      { label: muted ? `Unmute ${name}` : `Mute ${name}`, onPress: toggleMute },
      blocked
        ? { label: `Unblock ${name}`, onPress: async () => (await unblock(profile.id)) && setBlocked(false) }
        : {
            label: `Block ${name}`,
            destructive: true,
            onPress: () => confirmBlock(profile.id, name, () => (setBlocked(true), setFollowing(false))),
          },
      { label: 'Report', destructive: true, onPress: () => openReport('user', profile.id, name) },
    ]);
  }

  if (!profile) {
    return (
      <ThemedView style={[styles.flex, styles.pad]}>
        {back}
        {error ? <ThemedText type="small">{error}</ThemedText> : <SkeletonPage hero={0} />}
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
  bar: { flexDirection: 'row', justifyContent: 'space-between' },
  dots: { fontSize: 14, letterSpacing: 1 },
});
