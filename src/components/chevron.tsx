import { SymbolView } from 'expo-symbols';
import type { ColorValue } from 'react-native';

import { useTheme } from '@/theme';

/** The thin line chevron at the end of a tappable row, or pointing back inside a round back button. */
export function Chevron({ back = false, size, color }: { back?: boolean; size?: number; color?: ColorValue }) {
  const theme = useTheme();
  return (
    <SymbolView
      name={back ? { ios: 'chevron.left', android: 'chevron_left' } : { ios: 'chevron.right', android: 'chevron_right' }}
      size={size ?? (back ? 18 : 14)}
      weight="semibold"
      tintColor={color ?? (back ? theme.text : theme.text + '66')}
    />
  );
}
