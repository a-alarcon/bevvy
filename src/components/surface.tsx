import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { ReactNode } from 'react';
import { View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/theme';

const GLASS = isLiquidGlassAvailable();

/**
 * A card that matches the iOS 26 Liquid Glass tab bar: glass where iOS supports it,
 * a plain card color everywhere else (Android, older iOS).
 */
export function Surface({
  style,
  children,
  onLayout,
}: {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  onLayout?: (e: LayoutChangeEvent) => void;
}) {
  const theme = useTheme();
  const scheme = useColorScheme();
  if (GLASS) {
    return (
      <GlassView style={[{ overflow: 'hidden' }, style]} onLayout={onLayout} colorScheme={scheme === 'dark' ? 'dark' : 'light'}>
        {children}
      </GlassView>
    );
  }
  return (
    <View style={[{ backgroundColor: theme.card }, style]} onLayout={onLayout}>
      {children}
    </View>
  );
}
