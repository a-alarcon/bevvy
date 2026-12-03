import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/pressable';
import { ThemedText } from '@/components/themed-text';
import { MAX_PHOTOS, photoUrl, type PhotoDraft } from '@/lib/photos';
import { fonts, useTheme } from '@/theme';

/** Thumbnails with a remove button, plus an "Add photo" tile while there is room. */
export function PhotoPicker({ photos, onChange }: { photos: PhotoDraft[]; onChange: (photos: PhotoDraft[]) => void }) {
  const theme = useTheme();

  async function pick() {
    // No permission prompt needed: the system photo picker only hands over what you choose.
    const result = await ImagePicker.launchImageLibraryAsync({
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
        {photos.length < MAX_PHOTOS && (
          <Pressable
            onPress={pick}
            accessibilityRole="button"
            accessibilityLabel="Add photo"
            style={[styles.thumb, styles.add, { borderColor: theme.text + '33', backgroundColor: theme.paper }]}>
            <ThemedText style={{ fontSize: 26 }}>+</ThemedText>
            <ThemedText type="small">Add photo</ThemedText>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  row: { gap: 10, paddingTop: 6, paddingRight: 6 },
  thumb: { width: 96, height: 96, borderRadius: 14 },
  add: { borderWidth: 1, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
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
