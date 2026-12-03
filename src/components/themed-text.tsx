import { StyleSheet, Text, type TextProps } from 'react-native';

import { fonts, useTheme } from '@/theme';

export type ThemedTextProps = TextProps & {
  type?: 'default' | 'title' | 'small';
};

export function ThemedText({ style, type = 'default', ...rest }: ThemedTextProps) {
  const theme = useTheme();

  return <Text style={[{ color: theme.text }, styles[type], style]} {...rest} />;
}

const styles = StyleSheet.create({
  default: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 24 },
  small: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, opacity: 0.7 },
  title: { fontFamily: fonts.serif, fontSize: 34, lineHeight: 40, fontWeight: '600' },
});
