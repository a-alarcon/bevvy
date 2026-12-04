import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Pressable } from '@/components/pressable';
import { Segmented } from '@/components/segmented';
import { ThemedText } from '@/components/themed-text';
import { useProfile } from '@/hooks/use-profile';
import { loadFollowing, nameOf, usePeople, type Person } from '@/lib/people';
import { fonts, useTheme } from '@/theme';

// The database checks the same limits (20261217000000_sip_people.sql).
const MAX_TAGGED = 10;
const MAX_CROSS = 5;
const ROLES = [
  { value: 'tag', label: 'Tag' },
  { value: 'cross', label: 'Cross-post' },
] as const;

/**
 * Friends on a sip: tag them, or cross-post so it shows on their profile too once they accept.
 * Only people you follow can be added.
 */
export function FriendsPicker({
  tagged,
  invited,
  onChange,
}: {
  tagged: string[];
  invited: string[];
  onChange: (people: { tagged: string[]; invited: string[] }) => void;
}) {
  const theme = useTheme();
  const { userId } = useProfile();
  const [following, setFollowing] = useState<Person[]>([]);
  const [query, setQuery] = useState('');
  const chosen = [...invited, ...tagged];
  const named = usePeople(chosen); // people already on the post, even if you've since unfollowed them

  useEffect(() => {
    if (userId) loadFollowing(userId).then(setFollowing);
  }, [userId]);

  const q = query.trim().toLowerCase().replace(/^@/, '');
  const matches = q
    ? following
        .filter((p) => !chosen.includes(p.id))
        .filter((p) => [p.username, p.display_name].some((s) => s?.toLowerCase().includes(q)))
        .slice(0, 6)
    : [];
  const full = tagged.length >= MAX_TAGGED;
  const without = (ids: string[], id: string) => ids.filter((x) => x !== id);

  function add(p: Person) {
    if (full) return;
    onChange({ tagged: [...tagged, p.id], invited });
    setQuery('');
  }
  function setRole(id: string, role: 'tag' | 'cross') {
    if (role === 'cross' && !invited.includes(id) && invited.length < MAX_CROSS)
      onChange({ tagged: without(tagged, id), invited: [...invited, id] });
    if (role === 'tag' && invited.includes(id) && tagged.length < MAX_TAGGED)
      onChange({ tagged: [...tagged, id], invited: without(invited, id) });
  }

  return (
    <View style={[styles.card, { backgroundColor: theme.paper }]}>
      {chosen.map((id) => {
        const p = named.get(id) ?? following.find((f) => f.id === id);
        const name = p ? nameOf(p) : 'Someone';
        return (
          <View key={id} style={[styles.row, { borderBottomColor: theme.text + '22' }]}>
            <Avatar name={name} size={32} userId={id} />
            <ThemedText style={styles.flex} numberOfLines={1}>
              {name}
            </ThemedText>
            <Segmented
              label={`How ${name} is on this sip`}
              options={ROLES}
              value={invited.includes(id) ? 'cross' : 'tag'}
              onChange={(v) => v && setRole(id, v)}
              hug
              style={{ backgroundColor: theme.text + '0D' }}
            />
            <Pressable
              onPress={() => onChange({ tagged: without(tagged, id), invited: without(invited, id) })}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${name}`}
              hitSlop={10}>
              <ThemedText style={{ opacity: 0.5, fontSize: 20 }}>×</ThemedText>
            </Pressable>
          </View>
        );
      })}
      <TextInput
        style={[styles.input, { color: theme.text }]}
        value={query}
        onChangeText={setQuery}
        placeholder={full ? 'That’s everyone you can add' : 'Add someone you follow'}
        placeholderTextColor={theme.text + '66'}
        editable={!full}
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel="Add a friend"
      />
      {matches.map((p) => (
        <Pressable
          key={p.id}
          onPress={() => add(p)}
          accessibilityRole="button"
          accessibilityLabel={`Add ${nameOf(p)}`}
          style={styles.match}>
          <Avatar name={nameOf(p)} size={32} userId={p.id} />
          <View style={styles.flex}>
            <ThemedText numberOfLines={1}>{nameOf(p)}</ThemedText>
            {p.username && <ThemedText type="small">@{p.username}</ThemedText>}
          </View>
          <ThemedText style={{ color: theme.primary, fontWeight: '600' }}>Add</ThemedText>
        </Pressable>
      ))}
      {q && matches.length === 0 && (
        <ThemedText type="small" style={styles.empty}>
          {following.length ? 'No one you follow by that name.' : 'Follow friends to add them here.'}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  input: { fontFamily: fonts.sans, fontSize: 17, paddingVertical: 12 },
  match: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  empty: { paddingBottom: 12 },
});
