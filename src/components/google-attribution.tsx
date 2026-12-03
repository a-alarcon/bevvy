import { Text } from 'react-native';

import { useColorScheme } from '@/hooks/use-color-scheme';

// Required by Google wherever Places names show outside a Google map: exact text "Google Maps",
// Roboto 400, 12-16sp, #5E5E5E or white, one line, not translated.
export function GoogleAttribution() {
  const dark = useColorScheme() === 'dark';
  return (
    <Text
      numberOfLines={1}
      style={{ fontFamily: 'Roboto_400Regular', fontSize: 12, color: dark ? '#FFFFFF' : '#5E5E5E', paddingVertical: 4 }}>
      Google Maps
    </Text>
  );
}
