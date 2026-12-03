import 'expo-sqlite/localStorage/install';
import { Appearance } from 'react-native';

export type AppearanceChoice = 'auto' | 'light' | 'dark';

const KEY = 'bevvy.appearance';

export function savedAppearance(): AppearanceChoice {
  const v = localStorage.getItem(KEY);
  return v === 'light' || v === 'dark' ? v : 'auto';
}

/** useColorScheme() (and so useTheme()) follows this override everywhere in the app. */
export function setAppearance(choice: AppearanceChoice) {
  localStorage.setItem(KEY, choice);
  Appearance.setColorScheme(choice);
}
