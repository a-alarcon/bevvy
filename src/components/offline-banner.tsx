import * as Network from 'expo-network';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable } from '@/components/pressable';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/theme';

/** "You're offline" (design p.55), over every screen while there's no connection. */
export function OfflineBanner() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { isConnected } = Network.useNetworkState();
  const [checking, setChecking] = useState(false);
  if (isConnected !== false) return null;

  return (
    <View
      style={[styles.banner, { top: insets.top + 6, backgroundColor: theme.primary }]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite">
      <SymbolView name={{ ios: 'wifi.slash', android: 'wifi_off' }} size={20} tintColor={theme.onPrimary} />
      <View style={styles.flex}>
        <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>You&apos;re offline</ThemedText>
        <ThemedText type="small" style={{ color: theme.onPrimary }}>
          {checking ? 'Checking…' : 'Showing what we saved earlier'}
        </ThemedText>
      </View>
      <Pressable
        onPress={async () => {
          setChecking(true);
          await Network.getNetworkStateAsync(); // the banner hides by itself once the connection is back
          setChecking(false);
        }}
        accessibilityRole="button"
        style={[styles.retry, { backgroundColor: theme.paper }]}>
        <ThemedText type="small" style={{ opacity: 1, fontWeight: '600' }}>
          Retry
        </ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  banner: {
    position: 'absolute',
    left: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    boxShadow: '0 6px 18px rgba(0, 0, 0, 0.2)',
  },
  retry: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 14 },
});
