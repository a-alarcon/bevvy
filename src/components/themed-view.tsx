import { View, type ViewProps } from 'react-native';

import { useTheme } from '@/theme';

export type ThemedViewProps = ViewProps & {
  surface?: 'bg' | 'card' | 'paper';
};

export function ThemedView({ style, surface = 'bg', ...otherProps }: ThemedViewProps) {
  const theme = useTheme();

  return <View style={[{ backgroundColor: theme[surface] }, style]} {...otherProps} />;
}
