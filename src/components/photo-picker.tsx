import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { SymbolView } from 'expo-symbols';
import { Alert, Linking, ScrollView, StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/pressable';
import { ThemedText } from '@/components/themed-text';
import { MAX_PHOTOS, photoUrl, type PhotoDraft } from '@/lib/photos';
import { fonts, useTheme } from '@/theme';

/** Camera and Gallery tiles while there is room, then the thumbnails with a remove button. */
export function PhotoPicker({ photos, onChange }: { photos: PhotoDraft[]; onChange: (photos: PhotoDraft[]) => void }) {
  const theme = useTheme();

  async function pick(camera: boolean) {
    if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
      Alert.alert('Camera is off', 'Allow Bevvy to use the camera in Settings to take photos of your drinks.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ]);
      return;
    }
    // The gallery needs no permission prompt: the system photo picker only hands over what you choose.
    const result = camera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsMultipleSelection: true,
          selectionLimit: MAX_PHOTOS - photos.length,
          quality: 1, // full quality here; it is shrunk once, on upload
        });
    if (result.canceled) return;
    const picked = result.assets.map((a) => ({ uri: a.uri, width: a.width }));
    onChange([...photos, ...picked].slice(0, MAX_PHOTOS));
  }

  return (
    <View style={styles.field}>
      <ThemedText style={{ fontFamily: fonts.serif, fontSize: 20, lineHeight: 26, fontWeight: '700' }}>
        Photos{' '}
        <ThemedText type="small" style={{ fontFamily: fonts.sans, fontWeight: '400' }}>
          up to {MAX_PHOTOS} · optional
        </ThemedText>
      </ThemedText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {photos.length < MAX_PHOTOS &&
          (
            [
              { camera: true, label: 'Camera', icon: { ios: 'camera', android: 'photo_camera' } },
              { camera: false, label: 'Gallery', icon: { ios: 'photo.on.rectangle', android: 'photo_library' } },
            ] as const
          ).map((t) => (
            <Pressable
              key={t.label}
              onPress={() => pick(t.camera)}
              accessibilityRole="button"
              accessibilityLabel={t.camera ? 'Take a photo' : 'Add photos from your gallery'}
              style={[styles.thumb, styles.add, { borderColor: theme.text + '33', backgroundColor: theme.paper }]}>
              <SymbolView name={t.icon} size={24} tintColor={theme.text} />
              <ThemedText type="small" style={{ opacity: 1 }}>
                {t.label}
              </ThemedText>
            </Pressable>
          ))}
        {photos.map((p, i) => (
          <View key={p.path ?? p.uri}>
            <Image
              source={{ uri: p.path ? photoUrl(p.path) : p.uri }}
              style={styles.thumb}
              contentFit="cover"
              accessibilityLabel={`Photo ${i + 1}`}
            />
            <Pressable
              onPress={() => onChange(photos.filter((_, j) => j !== i))}
              accessibilityRole="button"
              accessibilityLabel={`Remove photo ${i + 1}`}
              hitSlop={8}
              style={[styles.remove, { backgroundColor: theme.primary }]}>
              <ThemedText style={{ color: theme.onPrimary, fontSize: 12, lineHeight: 14 }}>✕</ThemedText>
            </Pressable>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  row: { gap: 10, paddingTop: 6, paddingRight: 6 },
  thumb: { width: 96, height: 96, borderRadius: 14 },
  add: { borderWidth: 1, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: 6 },
  remove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
