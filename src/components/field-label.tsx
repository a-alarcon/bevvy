import { StyleSheet, type TextProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';

/** Small uppercase label above a form field ("NAME *"), as in the design's forms. */
export function FieldLabel({ style, ...props }: TextProps) {
  return <ThemedText type="small" style={[styles.label, style]} {...props} />;
}

const styles = StyleSheet.create({
  label: { fontSize: 12, lineHeight: 16, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' },
});
