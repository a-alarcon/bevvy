import { Image } from 'expo-image';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Alert, Modal, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { Pressable } from '@/components/pressable';
import { ThemedText } from '@/components/themed-text';
import { photoUrl } from '@/lib/photos';

/**
 * A sip's photos full screen on black (design p.85): swipe between them, "1 / 3" at the top, share,
 * and who posted it with the drink and cafe at the bottom.
 */
export function PhotoViewer({
  paths,
  start,
  onClose,
  author,
  authorId,
  caption,
  likes,
}: {
  paths: string[];
  start: number | null; // null = closed
  onClose: () => void;
  author: string;
  authorId: string;
  caption: string;
  likes: number;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const [sharing, setSharing] = useState(false);

  // Shares the photo itself, so Instagram, Messages and Save Image all work.
  async function share() {
    if (sharing) return;
    setSharing(true);
    try {
      const file = await File.downloadFileAsync(photoUrl(paths[page]), new File(Paths.cache, 'bevvy-photo.jpg'), { idempotent: true });
      await Sharing.shareAsync(file.uri, { mimeType: 'image/jpeg', UTI: 'public.jpeg' });
    } catch (e) {
      Alert.alert('Could not share', e instanceof Error ? e.message : String(e));
    } finally {
      setSharing(false);
    }
  }

  const round = (icon: 'xmark' | 'square.and.arrow.up', label: string, onPress: () => void) => (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={8} style={styles.round}>
      <SymbolView
        name={icon === 'xmark' ? { ios: 'xmark', android: 'close' } : { ios: 'square.and.arrow.up', android: 'share' }}
        size={18}
        weight="semibold"
        tintColor="#fff"
      />
    </Pressable>
  );

  return (
    <Modal
      visible={start !== null}
      animationType="fade"
      presentationStyle="overFullScreen"
      transparent
      onShow={() => setPage(start ?? 0)}
      onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
          {round('xmark', 'Close', onClose)}
          <ThemedText style={styles.count}>{paths.length > 1 ? `${page + 1} / ${paths.length}` : ''}</ThemedText>
          {round('square.and.arrow.up', 'Share photo', share)}
        </View>

        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          contentOffset={{ x: (start ?? 0) * width, y: 0 }}
          onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
          style={styles.flex}>
          {paths.map((p, i) => (
            <Image
              key={p}
              source={{ uri: photoUrl(p) }}
              style={{ width, height: '100%' }}
              contentFit="contain"
              accessibilityLabel={`Photo ${i + 1} of ${paths.length}`}
            />
          ))}
        </ScrollView>

        <View style={[styles.bottom, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.row}>
            <Avatar name={author} size={36} userId={authorId} />
            <View style={styles.flex}>
              <ThemedText style={styles.white}>{author}</ThemedText>
              <ThemedText type="small" style={[styles.white, { opacity: 0.7 }]} numberOfLines={1}>
                {caption}
              </ThemedText>
            </View>
            <SymbolView name={{ ios: 'heart.fill', android: 'favorite' }} size={18} tintColor="#E8A0AE" />
            <ThemedText style={styles.white}>{likes}</ThemedText>
          </View>
          {paths.length > 1 && (
            <View style={styles.dots} accessible={false}>
              {paths.map((p, i) => (
                <View key={p} style={[styles.dot, { opacity: i === page ? 0.9 : 0.3 }]} />
              ))}
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  // Always dark, like the design, whatever the app's theme.
  backdrop: { flex: 1, backgroundColor: '#140D0B' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 12 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff26' },
  count: { color: '#fff', fontWeight: '600' },
  bottom: { paddingHorizontal: 20, paddingTop: 16, gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  white: { color: '#fff', opacity: 1, fontWeight: '600' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#fff' },
});
