import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { showSheet } from '@/components/dialogs';
import { Pressable } from '@/components/pressable';
import { ThemedText } from '@/components/themed-text';
import { avatarUrl, changeAvatar, setAvatar, useAvatarPath } from '@/lib/avatars';
import { fonts, useTheme } from '@/theme';

/**
 * Someone's profile photo, or their initial on a pink circle. Pass userId and the photo is looked up for you
 * (batched and cached, see lib/avatars); without it, or before it loads, the initial shows.
 */
export function Avatar({ name, size, userId }: { name: string; size: number; userId?: string | null }) {
  const theme = useTheme();
  const path = useAvatarPath(userId);
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: theme.pink }]} accessible={false}>
      <ThemedText style={[styles.initial, { color: theme.onPrimary, fontSize: size * 0.42, lineHeight: size * 0.52 }]}>
        {(name.trim() || '?')[0].toUpperCase()}
      </ThemedText>
      {path && <Image source={{ uri: avatarUrl(path) }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />}
    </View>
  );
}

/** Your own photo with a camera badge (design p.5, p.84). Tap to pick a photo, or to change or remove it. */
export function EditableAvatar({ name, userId, size = 96 }: { name: string; userId: string | null; size?: number }) {
  const theme = useTheme();
  const path = useAvatarPath(userId);
  const [busy, setBusy] = useState(false);

  async function run(job: () => Promise<unknown>) {
    setBusy(true);
    try {
      await job();
    } catch (e) {
      Alert.alert('Could not change your photo', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  function press() {
    if (!userId || busy) return;
    if (!path) return run(() => changeAvatar(userId));
    showSheet(
      [
        { label: 'Choose a new photo', onPress: () => run(() => changeAvatar(userId)) },
        { label: 'Remove photo', destructive: true, onPress: () => run(() => setAvatar(userId, null)) },
      ],
      'Profile photo',
    );
  }

  return (
    <Pressable
      onPress={press}
      accessibilityRole="button"
      accessibilityLabel={path ? 'Change profile photo' : 'Add a profile photo'}
      accessibilityState={{ busy }}
      style={[styles.editable, { width: size, height: size }]}>
      <Avatar name={name} size={size} userId={userId} />
      {busy && (
        <View style={[StyleSheet.absoluteFill, styles.busy, { borderRadius: size / 2 }]}>
          <ActivityIndicator color="#fff" />
        </View>
      )}
      <View style={[styles.badge, { backgroundColor: theme.primary, borderColor: theme.bg }]}>
        <SymbolView name={{ ios: 'camera.fill', android: 'photo_camera' }} size={15} tintColor={theme.onPrimary} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  editable: { alignSelf: 'center' },
  busy: { backgroundColor: '#0006', alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circle: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  initial: { fontFamily: fonts.serif, fontWeight: '600' },
});
