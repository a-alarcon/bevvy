import { useSyncExternalStore } from 'react';
import { Appearance } from 'react-native';

import { subscribeAppearance } from '@/lib/appearance';

/** 'light' or 'dark', updating every screen when it changes (React Native's own hook misses Preferences changes). */
export function useColorScheme() {
  return useSyncExternalStore(subscribeAppearance, () => Appearance.getColorScheme() ?? 'light');
}
