import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { BackHeader } from '@/components/back-header';
import { Pressable } from '@/components/pressable';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { unblock } from '@/lib/safety';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme';

type Blocked = { blocked_id: string; profile: { username: string | null; display_name: string | null } | null };

/** People you blocked, with Unblock. */
export default function BlockedScreen() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const [rows, setRows] = useState<Blocked[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      supabase
        .from('blocks')
        .select('blocked_id, profile:profiles!blocks_blocked_id_fkey(username, display_name)')
        .order('created_at', { ascending: false })
        .then(({ data }) => {
          if (!cancelled) setRows((data ?? []) as unknown as Blocked[]);
        });
      return () => {
        cancelled = true;
      };
    }, []),
  );

  return (
    <ThemedView style={styles.flex}>
      <BackHeader title="Blocked accounts" />
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 40 }]}>
        {rows?.length === 0 && <ThemedText type="small">You haven&apos;t blocked anyone.</ThemedText>}
        {!!rows?.length && (
          <View style={[styles.card, { backgroundColor: theme.card }]}>
            {rows.map((r) => {
              const name = r.profile?.display_name || r.profile?.username || 'Someone';
              return (
                <View key={r.blocked_id} style={styles.row}>
                  <Avatar name={name} size={40} userId={r.blocked_id} />
                  <View style={styles.flex}>
                    <ThemedText style={{ fontWeight: '600' }}>{name}</ThemedText>
                    {r.profile?.username && <ThemedText type="small">@{r.profile.username}</ThemedText>}
                  </View>
                  <Pressable
                    onPress={async () => {
                      if (await unblock(r.blocked_id)) setRows((prev) => prev?.filter((x) => x.blocked_id !== r.blocked_id) ?? null);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Unblock ${name}`}
                    style={[styles.pill, { backgroundColor: theme.bg }]}>
                    <ThemedText type="small" style={{ opacity: 1, fontWeight: '600' }}>
                      Unblock
                    </ThemedText>
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 12, padding: 20, paddingTop: 4 },
  card: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16 },
});
