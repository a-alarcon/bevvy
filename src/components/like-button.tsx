import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { Pressable } from '@/components/pressable';
import { ThemedText } from '@/components/themed-text';
import { useProfile } from '@/hooks/use-profile';
import { haptic } from '@/lib/preferences';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme';

/**
 * Heart + count for a sip, or for a comment when commentId is given. Flips at once, flips back if the database says no.
 * Give it a key that changes when the parent reloads.
 */
export function LikeButton({
  sipId,
  commentId,
  liked: initialLiked,
  count: initialCount,
}: {
  sipId?: string;
  commentId?: string;
  liked: boolean;
  count: number;
}) {
  const theme = useTheme();
  const { userId } = useProfile();
  const [liked, setLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (!userId) return;
    const next = !liked;
    setBusy(true);
    setLiked(next);
    haptic();
    setCount((c) => c + (next ? 1 : -1));
    const [table, column, id] = commentId ? ['comment_likes', 'comment_id', commentId] : ['likes', 'sip_id', sipId];
    const { error } = next
      ? await supabase.from(table).insert({ user_id: userId, [column]: id })
      : await supabase.from(table).delete().eq('user_id', userId).eq(column, id);
    // 23505 = already liked (e.g. on another screen): that's the state we wanted anyway.
    if (error && error.code !== '23505') {
      setLiked(!next);
      setCount((c) => c + (next ? -1 : 1));
    }
    setBusy(false);
  }

  return (
    <Pressable
      onPress={toggle}
      disabled={busy}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityState={{ selected: liked, busy }}
      accessibilityLabel={`${liked ? 'Unlike' : 'Like'}, ${count} ${count === 1 ? 'like' : 'likes'}`}
      style={styles.row}>
      <ThemedText style={{ color: liked ? theme.pink : theme.text, fontSize: 18 }}>{liked ? '♥' : '♡'}</ThemedText>
      <ThemedText type="small" style={{ opacity: 1 }}>
        {count}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32 },
});
