import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/theme';

const GLASS = isLiquidGlassAvailable();

/**
 * A card that matches the iOS 26 Liquid Glass tab bar: glass where iOS supports it,
 * a plain card color everywhere else (Android, older iOS).
 */
export function Surface({ style, children }: { style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const theme = useTheme();
  const scheme = useColorScheme();
  if (GLASS) {
    return (
      <GlassView style={[{ overflow: 'hidden' }, style]} colorScheme={scheme === 'dark' ? 'dark' : 'light'}>
        {children}
      </GlassView>
    );
  }
  return <View style={[{ backgroundColor: theme.card }, style]}>{children}</View>;
}
