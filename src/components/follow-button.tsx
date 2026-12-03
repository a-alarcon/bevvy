import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { Pressable } from '@/components/pressable';
import { ThemedText } from '@/components/themed-text';
import { useProfile } from '@/hooks/use-profile';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme';

/** Follow / Following toggle. Flips at once and flips back if the database says no. */
export function FollowButton({
  targetId,
  following,
  onChange,
}: {
  targetId: string;
  following: boolean;
  onChange: (following: boolean) => void;
}) {
  const theme = useTheme();
  const { userId } = useProfile();
  const [busy, setBusy] = useState(false);

  if (!userId || userId === targetId) return null;

  async function toggle() {
    if (!userId) return;
    const next = !following;
    setBusy(true);
    onChange(next);
    const { error } = next
      ? await supabase.from('follows').insert({ follower_id: userId, followee_id: targetId })
      : await supabase.from('follows').delete().eq('follower_id', userId).eq('followee_id', targetId);
    // 23505 = already following (e.g. tapped on two screens): that's the state we wanted anyway.
    if (error && error.code !== '23505') onChange(!next);
    setBusy(false);
  }

  return (
    <Pressable
      onPress={toggle}
      disabled={busy}
      accessibilityRole="button"
      accessibilityState={{ selected: following, busy }}
      accessibilityLabel={following ? 'Following. Tap to unfollow' : 'Follow'}
      style={[styles.button, { backgroundColor: following ? theme.card : theme.primary }]}>
      <ThemedText type="small" style={{ opacity: 1, fontWeight: '600', color: following ? theme.text : theme.onPrimary }}>
        {following ? '✓ Following' : 'Follow'}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minWidth: 96, minHeight: 36, paddingHorizontal: 16, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
