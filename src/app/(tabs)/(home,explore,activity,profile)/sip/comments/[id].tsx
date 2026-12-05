import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable } from '@/components/pressable';
import { Avatar } from '@/components/avatar';
import { BackHeader } from '@/components/back-header';
import { LikeButton } from '@/components/like-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useProfile } from '@/hooks/use-profile';
import { showConfirm } from '@/components/dialogs';
import { SkeletonRows } from '@/components/skeleton';
import { supabase } from '@/lib/supabase';
import { timeAgo } from '@/lib/time';
import { fonts, useTheme } from '@/theme';

type Comment = {
  id: string;
  user_id: string;
  parent_id: string | null;
  body: string;
  created_at: string;
  profiles: { username: string | null; display_name: string | null } | null;
  comment_likes: { user_id: string }[];
};

// shortcut: likers come with each comment (fine at 200 comments), no @mentions and no paging (first 200 comments).
export default function CommentsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { userId, profile } = useProfile();
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [sipAuthor, setSipAuthor] = useState<string | null>(null);
  const [body, setBody] = useState('');
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [busy, setBusy] = useState(false);
  const [loads, setLoads] = useState(0); // remounts the hearts after a reload
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [c, s] = await Promise.all([
      supabase
        .from('comments')
        .select('id, user_id, parent_id, body, created_at, profiles!comments_user_id_fkey(username, display_name), comment_likes(user_id)')
        .eq('sip_id', id)
        .order('created_at')
        .limit(200),
      supabase.from('sips').select('user_id').eq('id', id).maybeSingle(),
    ]);
    setError(c.error?.message ?? null);
    setComments((c.data as unknown as Comment[] | null) ?? []);
    setSipAuthor(s.data?.user_id ?? null);
    setLoads((n) => n + 1);
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function send() {
    const text = body.trim();
    if (!text) return;
    setBusy(true);
    setError(null);
    const { error } = await supabase
      .from('comments')
      .insert({ sip_id: id, body: text, parent_id: replyTo ? (replyTo.parent_id ?? replyTo.id) : null });
    setBusy(false);
    if (error) return setError(error.message);
    setBody('');
    setReplyTo(null);
    load();
  }

  function remove(c: Comment) {
    showConfirm({
      title: 'Delete comment?',
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: async () => {
        const { error } = await supabase.from('comments').delete().eq('id', c.id);
        if (error) Alert.alert('Could not delete', error.message);
        else load();
      },
    });
  }

  const nameOf = (c: Comment) => c.profiles?.display_name || c.profiles?.username || 'Someone';
  const canDelete = (c: Comment) => c.user_id === userId || sipAuthor === userId;

  const row = (c: Comment, reply: boolean) => (
    <Pressable
      key={c.id}
      onLongPress={canDelete(c) ? () => remove(c) : undefined}
      accessibilityHint={canDelete(c) ? 'Long press to delete' : undefined}
      style={[styles.comment, reply && styles.reply]}>
      <Pressable onPress={() => router.push({ pathname: '/user/[id]', params: { id: c.user_id } })} accessibilityRole="link">
        <Avatar name={nameOf(c)} size={reply ? 28 : 36} userId={c.user_id} />
      </Pressable>
      <View style={styles.flex}>
        <ThemedText>
          <ThemedText style={{ fontWeight: '600' }}>{nameOf(c)} </ThemedText>
          {c.user_id === sipAuthor && (
            <ThemedText type="small" style={[styles.badge, { color: theme.pink, opacity: 1 }]}>
              AUTHOR{' '}
            </ThemedText>
          )}
          {c.body}
        </ThemedText>
        <View style={styles.meta}>
          <ThemedText type="small">{timeAgo(c.created_at)}</ThemedText>
          <Pressable onPress={() => setReplyTo(c)} accessibilityRole="button" accessibilityLabel={`Reply to ${nameOf(c)}`} hitSlop={8}>
            <ThemedText type="small" style={{ fontWeight: '600' }}>
              Reply
            </ThemedText>
          </Pressable>
        </View>
      </View>
      <LikeButton
        key={`${c.id}-${loads}`}
        commentId={c.id}
        liked={c.comment_likes.some((l) => l.user_id === userId)}
        count={c.comment_likes.length}
      />
    </Pressable>
  );

  const top = comments?.filter((c) => !c.parent_id) ?? [];
  const repliesTo = (parentId: string) => comments?.filter((c) => c.parent_id === parentId) ?? [];

  return (
    <ThemedView style={styles.flex}>
      <BackHeader title="Comments" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <ThemedText style={styles.heading}>Comments · {comments?.length ?? 0}</ThemedText>
          {comments === null && !error && <SkeletonRows round count={4} />}
          {comments?.length === 0 && <ThemedText type="small">No comments yet. Say something nice.</ThemedText>}
          {top.map((c) => (
            <View key={c.id}>
              {row(c, false)}
              {repliesTo(c.id).map((r) => row(r, true))}
            </View>
          ))}
        </ScrollView>

        <View style={[styles.composer, { paddingBottom: insets.bottom + 8 }]}>
          {replyTo && (
            <Pressable
              onPress={() => setReplyTo(null)}
              accessibilityRole="button"
              accessibilityLabel={`Replying to ${nameOf(replyTo)}. Tap to cancel`}
              style={[styles.replyChip, { backgroundColor: theme.card }]}>
              <ThemedText type="small" style={{ opacity: 1 }}>
                Replying to {nameOf(replyTo)} ✕
              </ThemedText>
            </Pressable>
          )}
          {error && (
            <ThemedText type="small" style={{ color: theme.error, opacity: 1 }} accessibilityRole="alert">
              {error}
            </ThemedText>
          )}
          <View style={[styles.inputRow, { backgroundColor: theme.card }]}>
            <Avatar name={profile?.display_name || profile?.username || '?'} size={30} userId={userId} />
            <TextInput
              style={[styles.input, { color: theme.text }]}
              value={body}
              onChangeText={setBody}
              placeholder="Add a comment..."
              placeholderTextColor={theme.text + '66'}
              maxLength={500}
              multiline
              accessibilityLabel="Comment"
            />
            <Pressable
              onPress={send}
              disabled={busy || !body.trim()}
              accessibilityRole="button"
              accessibilityLabel="Send comment"
              style={[styles.send, { backgroundColor: theme.primary, opacity: busy || !body.trim() ? 0.5 : 1 }]}>
              <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>↑</ThemedText>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 14, padding: 20 },
  heading: { fontFamily: fonts.serif, fontSize: 22, fontWeight: '600' },
  comment: { flexDirection: 'row', gap: 10, paddingVertical: 4 },
  reply: { marginLeft: 46 },
  badge: { fontSize: 11, letterSpacing: 1, fontWeight: '700' },
  meta: { flexDirection: 'row', gap: 16, marginTop: 2 },
  composer: { gap: 8, paddingHorizontal: 16, paddingTop: 8 },
  replyChip: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 24, paddingLeft: 6, paddingRight: 6, paddingVertical: 6 },
  input: { flex: 1, fontFamily: fonts.sans, fontSize: 16, maxHeight: 120, paddingVertical: 8 },
  send: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
