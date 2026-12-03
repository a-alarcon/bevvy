import 'expo-sqlite/localStorage/install';
import { useSyncExternalStore } from 'react';
import { Appearance } from 'react-native';

export type AppearanceChoice = 'auto' | 'light' | 'dark';

const KEY = 'bevvy.appearance';
// Appearance.setColorScheme changes the scheme without telling screens already on screen, so we tell them ourselves.
const listeners = new Set<() => void>();

export function savedAppearance(): AppearanceChoice {
  const v = localStorage.getItem(KEY);
  return v === 'light' || v === 'dark' ? v : 'auto';
}

/** useColorScheme() (and so useTheme()) follows this override everywhere in the app. */
export function setAppearance(choice: AppearanceChoice) {
  localStorage.setItem(KEY, choice);
  Appearance.setColorScheme(choice);
  listeners.forEach((l) => l());
}

/** For useSyncExternalStore: fires on a choice in Preferences and on a system light/dark change. */
export function subscribeAppearance(listener: () => void) {
  listeners.add(listener);
  const sub = Appearance.addChangeListener(listener);
  return () => {
    listeners.delete(listener);
    sub.remove();
  };
}

/** The current Preferences choice, updating when it changes. */
export function useAppearanceChoice() {
  return useSyncExternalStore(subscribeAppearance, savedAppearance);
}
