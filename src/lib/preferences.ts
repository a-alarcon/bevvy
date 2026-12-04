import 'expo-sqlite/localStorage/install';
import * as Haptics from 'expo-haptics';
import { Linking, Platform } from 'react-native';

// Preferences (design p.92) live on this phone only, like Appearance.

export type DistanceUnit = 'km' | 'mi';
export type DirectionsApp = 'apple' | 'google' | 'waze';

const UNIT = 'bevvy.distanceUnit';
const DIRECTIONS = 'bevvy.directionsApp';
const HAPTICS = 'bevvy.haptics';

export const distanceUnit = (): DistanceUnit => (localStorage.getItem(UNIT) === 'mi' ? 'mi' : 'km');
export const setDistanceUnit = (u: DistanceUnit) => localStorage.setItem(UNIT, u);

/** Apple Maps on iPhone and Google Maps on Android, until you pick another. */
export function directionsApp(): DirectionsApp {
  const v = localStorage.getItem(DIRECTIONS);
  if (v === 'google' || v === 'waze' || (v === 'apple' && Platform.OS === 'ios')) return v;
  return Platform.OS === 'ios' ? 'apple' : 'google';
}
export const setDirectionsApp = (a: DirectionsApp) => localStorage.setItem(DIRECTIONS, a);

export const hapticsOn = () => localStorage.getItem(HAPTICS) !== 'off';
export const setHapticsOn = (on: boolean) => localStorage.setItem(HAPTICS, on ? 'on' : 'off');

/** A light tap for toggles (like, heart, save); a success buzz for posting. Does nothing when Haptics is off. */
export function haptic(kind: 'tap' | 'success' = 'tap') {
  if (!hapticsOn()) return;
  (kind === 'success' ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success) : Haptics.selectionAsync()).catch(() => {});
}

/** "1.2 km" or "0.7 mi". */
export function distanceText(km: number) {
  const d = distanceUnit() === 'mi' ? km * 0.621371 : km;
  return `${d < 10 ? d.toFixed(1) : Math.round(d)} ${distanceUnit()}`;
}

/**
 * Opens directions in your chosen app. All three are web links that the app takes over when it's installed,
 * so they still work (in the browser) when it isn't.
 */
export function openDirections(name: string, lat: number | null, lng: number | null) {
  const label = encodeURIComponent(name);
  const at = lat !== null && lng !== null ? `${lat},${lng}` : null;
  const app = directionsApp();
  Linking.openURL(
    app === 'apple'
      ? `https://maps.apple.com/?q=${label}${at ? `&ll=${at}` : ''}`
      : app === 'waze'
        ? at
          ? `https://waze.com/ul?ll=${at}&navigate=yes`
          : `https://waze.com/ul?q=${label}&navigate=yes`
        : `https://www.google.com/maps/search/?api=1&query=${at ?? label}`,
  );
}
