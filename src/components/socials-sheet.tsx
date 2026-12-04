import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Linking, StyleSheet, View } from 'react-native';

import { BottomSheet } from '@/components/bottom-sheet';
import { Pressable } from '@/components/pressable';
import { ThemedText } from '@/components/themed-text';
import { fonts, useTheme } from '@/theme';

type Handles = { ig_handle: string | null; tiktok_handle: string | null; facebook_handle: string | null; website: string | null };
export type Social = { label: string; icon: SymbolViewProps['name']; handle: string; url: string };

/** A spot's social links, in the design's order. Only the ones it has. */
export function socialsOf(p: Handles): Social[] {
  const links: (Social | '' | null)[] = [
    p.ig_handle && {
      label: 'Instagram',
      icon: { ios: 'camera', android: 'photo_camera' },
      handle: `@${p.ig_handle}`,
      url: `https://instagram.com/${p.ig_handle}`,
    },
    p.tiktok_handle && {
      label: 'TikTok',
      icon: { ios: 'music.note', android: 'music_note' },
      handle: `@${p.tiktok_handle}`,
      url: `https://www.tiktok.com/@${p.tiktok_handle}`,
    },
    p.facebook_handle && {
      label: 'Facebook',
      icon: { ios: 'f.circle', android: 'public' },
      handle: p.facebook_handle,
      url: `https://facebook.com/${p.facebook_handle}`,
    },
    p.website && {
      label: 'Website',
      icon: { ios: 'globe', android: 'language' },
      handle: p.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''),
      url: /^https?:\/\//.test(p.website) ? p.website : `https://${p.website}`,
    },
  ];
  return links.filter((x): x is Social => !!x);
}

/** "Instagram and socials" (design p.103): each link with an Open button. */
// shortcut: no "Latest on Instagram" photos or follower counts; that needs Instagram's API.
export function SocialsSheet({
  name,
  socials,
  visible,
  onClose,
}: {
  name: string;
  socials: Social[];
  visible: boolean;
  onClose: () => void;
}) {
  const theme = useTheme();
  return (
    <BottomSheet visible={visible} onClose={onClose} label="socials">
      <View style={styles.head}>
        <View style={styles.flex}>
          <ThemedText style={styles.title} numberOfLines={1}>
            {name}
          </ThemedText>
          <ThemedText type="small">Instagram and socials</ThemedText>
        </View>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={8}
          style={[styles.close, { backgroundColor: theme.text + '12' }]}>
          <SymbolView name={{ ios: 'xmark', android: 'close' }} size={14} weight="semibold" tintColor={theme.text} />
        </Pressable>
      </View>
      <View style={[styles.card, { backgroundColor: theme.card }]}>
        {socials.map((s, i) => (
          <View key={s.label} style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.text + '22' }]}>
            <View style={[styles.icon, { backgroundColor: theme.text + '0D' }]}>
              <SymbolView name={s.icon} size={20} tintColor={theme.text} />
            </View>
            <View style={styles.flex}>
              <ThemedText style={{ fontWeight: '600' }}>{s.label}</ThemedText>
              <ThemedText type="small" numberOfLines={1}>
                {s.handle}
              </ThemedText>
            </View>
            <Pressable
              onPress={() => Linking.openURL(s.url)}
              accessibilityRole="link"
              accessibilityLabel={`Open ${name} on ${s.label}`}
              style={[styles.open, { backgroundColor: theme.primary }]}>
              <ThemedText type="small" style={{ color: theme.onPrimary, opacity: 1, fontWeight: '600' }}>
                Open
              </ThemedText>
            </Pressable>
          </View>
        ))}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontFamily: fonts.serif, fontSize: 24, lineHeight: 30, fontWeight: '700' },
  close: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: 20, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  icon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  open: { paddingHorizontal: 16, minHeight: 34, borderRadius: 17, justifyContent: 'center' },
});
