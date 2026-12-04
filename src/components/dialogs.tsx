import { useSyncExternalStore } from 'react';
import { Pressable as PlainPressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable } from '@/components/pressable';
import { ThemedText } from '@/components/themed-text';
import { fonts, useTheme } from '@/theme';

/**
 * Bevvy's own menus and confirm boxes (design p.17–18, 47–49, 83), used instead of the system Alert.
 * Call showSheet / showConfirm from anywhere; <DialogHost /> in the root layout draws them.
 */
// shortcut: drawn over the app, not in a native modal, so don't call these from a screen shown as a modal.

type Action = { label: string; destructive?: boolean; onPress: () => void };
type Dialog =
  | { kind: 'sheet'; title?: string; actions: Action[] }
  | { kind: 'confirm'; title: string; message?: string; confirmLabel: string; destructive?: boolean; onConfirm: () => void };

let current: Dialog | null = null;
const listeners = new Set<() => void>();
const set = (d: Dialog | null) => {
  current = d;
  listeners.forEach((l) => l());
};
const close = () => set(null);

/** A menu sliding up from the bottom, with a separate Cancel. */
export function showSheet(actions: Action[], title?: string) {
  set({ kind: 'sheet', title, actions });
}

/** A centered "Are you sure?" card. */
export function showConfirm(d: { title: string; message?: string; confirmLabel: string; destructive?: boolean; onConfirm: () => void }) {
  set({ kind: 'confirm', ...d });
}

export function DialogHost() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const d = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
  if (!d) return null;

  // Run the choice after closing, so a screen it opens isn't covered.
  const choose = (fn: () => void) => () => {
    close();
    fn();
  };

  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(150)} style={[StyleSheet.absoluteFill, styles.scrim]}>
        <PlainPressable onPress={close} style={StyleSheet.absoluteFill} accessibilityLabel="Close" />
      </Animated.View>

      {d.kind === 'sheet' ? (
        <Animated.View
          entering={SlideInDown.duration(240).easing(Easing.out(Easing.cubic))}
          exiting={SlideOutDown.duration(180)}
          style={[styles.sheetWrap, { paddingBottom: insets.bottom + 8 }]}>
          <View style={[styles.group, { backgroundColor: theme.card }]}>
            {d.title && (
              <ThemedText type="small" style={styles.sheetTitle}>
                {d.title}
              </ThemedText>
            )}
            {/* Long lists (like Default city) scroll inside the sheet instead of running off the screen. */}
            <ScrollView style={{ maxHeight: height * 0.6 }} alwaysBounceVertical={false} showsVerticalScrollIndicator={false}>
              {d.actions.map((a, i) => (
                <Pressable
                  key={a.label}
                  onPress={choose(a.onPress)}
                  accessibilityRole="button"
                  style={[styles.row, (i > 0 || d.title) && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.text + '22' }]}>
                  <ThemedText style={{ color: a.destructive ? theme.error : theme.text }}>{a.label}</ThemedText>
                </Pressable>
              ))}
            </ScrollView>
          </View>
          <Pressable onPress={close} accessibilityRole="button" style={[styles.cancel, { backgroundColor: theme.card }]}>
            <ThemedText style={{ fontWeight: '600' }}>Cancel</ThemedText>
          </Pressable>
        </Animated.View>
      ) : (
        <View style={styles.center} pointerEvents="box-none">
          <Animated.View
            entering={FadeIn.duration(160)}
            exiting={FadeOut.duration(120)}
            style={[styles.card, { backgroundColor: theme.card }]}>
            <ThemedText style={styles.title}>{d.title}</ThemedText>
            {d.message && (
              <ThemedText type="small" style={styles.message}>
                {d.message}
              </ThemedText>
            )}
            <Pressable
              onPress={choose(d.onConfirm)}
              accessibilityRole="button"
              style={[styles.confirm, { backgroundColor: d.destructive ? theme.error : theme.primary }]}>
              <ThemedText style={{ fontWeight: '600', color: d.destructive ? theme.onDrink : theme.onPrimary }}>
                {d.confirmLabel}
              </ThemedText>
            </Pressable>
            <Pressable onPress={close} accessibilityRole="button" style={styles.plain}>
              <ThemedText style={{ fontWeight: '600' }}>Cancel</ThemedText>
            </Pressable>
          </Animated.View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: 'rgba(0, 0, 0, 0.35)' },
  sheetWrap: { position: 'absolute', left: 10, right: 10, bottom: 0, gap: 10 },
  group: { borderRadius: 24, overflow: 'hidden' },
  sheetTitle: { textAlign: 'center', paddingTop: 14, paddingBottom: 10 },
  row: { paddingHorizontal: 20, paddingVertical: 16 },
  cancel: { borderRadius: 24, minHeight: 54, alignItems: 'center', justifyContent: 'center' },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 340, borderRadius: 28, padding: 22, gap: 10, alignItems: 'stretch' },
  title: { fontFamily: fonts.serif, fontSize: 22, lineHeight: 28, fontWeight: '700', textAlign: 'center' },
  message: { textAlign: 'center', marginBottom: 6 },
  confirm: { minHeight: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  plain: { alignSelf: 'center', padding: 8 },
});
