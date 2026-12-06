import * as Location from 'expo-location';
import { Alert, Linking } from 'react-native';
import { distanceKm } from '@/lib/explore';

/** Where you are, for a "find me" button. Asks the first time; explains and returns null if it can't. */
export async function findMe() {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) {
    Alert.alert('Location is off', 'Allow Bevvy to use your location in Settings to see where you are on the map.', [
      { text: 'Not now', style: 'cancel' },
      { text: 'Open Settings', onPress: () => Linking.openSettings() },
    ]);
    return null;
  }
  try {
    const here = (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync());
    return { latitude: here.coords.latitude, longitude: here.coords.longitude, latitudeDelta: 0.02, longitudeDelta: 0.02 };
  } catch {
    Alert.alert("Couldn't find you", 'Check that Location Services are on, then try again.');
    return null;
  }
}

/** The map region for a city name, e.g. "Makati", or null if it can't be found. */
export async function cityRegion(city: string) {
  try {
    const [hit] = await Location.geocodeAsync(city);
    return hit ? { latitude: hit.latitude, longitude: hit.longitude, latitudeDelta: 0.06, longitudeDelta: 0.06 } : null;
  } catch {
    return null;
  }
}

/** Browse by city in Explore: the major cities of Metro and Greater Manila, with rough centers. */
export const MANILA_CITIES = [
  { name: 'Makati', latitude: 14.5547, longitude: 121.0244 },
  { name: 'BGC, Taguig', latitude: 14.5509, longitude: 121.0494 },
  { name: 'Quezon City', latitude: 14.676, longitude: 121.0437 },
  { name: 'Manila', latitude: 14.5995, longitude: 120.9842 },
  { name: 'Pasig', latitude: 14.5764, longitude: 121.0851 },
  { name: 'Mandaluyong', latitude: 14.5794, longitude: 121.0359 },
  { name: 'San Juan', latitude: 14.6019, longitude: 121.0355 },
  { name: 'Pasay', latitude: 14.5378, longitude: 121.0014 },
  { name: 'Parañaque', latitude: 14.4793, longitude: 121.0198 },
  { name: 'Alabang, Muntinlupa', latitude: 14.4231, longitude: 121.0415 },
  { name: 'Las Piñas', latitude: 14.4445, longitude: 120.9939 },
  { name: 'Marikina', latitude: 14.6507, longitude: 121.1029 },
  { name: 'Caloocan', latitude: 14.6507, longitude: 120.9668 },
  { name: 'Valenzuela', latitude: 14.7011, longitude: 120.983 },
  { name: 'Antipolo', latitude: 14.5864, longitude: 121.176 },
  { name: 'Cainta', latitude: 14.5786, longitude: 121.1222 },
  { name: 'Bacoor', latitude: 14.459, longitude: 120.929 },
  { name: 'Imus', latitude: 14.4297, longitude: 120.9367 },
  { name: 'Santa Rosa', latitude: 14.3122, longitude: 121.1114 },
] as const;

// Areas name the city last ("Legazpi Village, Makati"); these two cities go by a district in Browse by city.
const AREA_CITY: Record<string, string> = { Taguig: 'BGC, Taguig', Muntinlupa: 'Alabang, Muntinlupa' };

/** Which Browse-by-city city a spot is in: from its area, else the nearest city center within 8 km, else null. */
export function cityOf(s: { area?: string | null; lat?: number | null; lng?: number | null }) {
  const last = s.area?.split(',').pop()?.trim();
  const named = last && (AREA_CITY[last] ?? last);
  if (named && MANILA_CITIES.some((c) => c.name === named)) return named;
  if (s.lat == null || s.lng == null) return null;
  const at = { latitude: s.lat, longitude: s.lng };
  const near = MANILA_CITIES.reduce((best, c) => (distanceKm(at, c) < distanceKm(at, best) ? c : best));
  return distanceKm(at, near) <= 8 ? near.name : null;
}

// Each city its own hand-picked color, [light, dark]. The prettiest (the app's own rose, matcha, ube) go to the cities with the most spots.
// shortcut: ranked by starting spots on 2026-12-06 (Makati 51, QC 37, BGC 33, Pasig 24, Manila 16...); re-rank if that order shifts a lot.
const CITY_COLORS: Record<(typeof MANILA_CITIES)[number]['name'], [string, string]> = {
  Makati: ['#C4677A', '#E8A0AE'], // rose
  'Quezon City': ['#4E6A37', '#8FAE6B'], // matcha
  'BGC, Taguig': ['#7E5C86', '#B491BA'], // ube
  Pasig: ['#B5603F', '#E08A68'], // terracotta
  Manila: ['#2F6E6A', '#6FB3AC'], // teal
  'Alabang, Muntinlupa': ['#A8822A', '#D6B25E'], // mustard
  'San Juan': ['#4A6491', '#8FA6CF'], // slate blue
  Pasay: ['#8A3F5C', '#C9789A'], // plum
  Parañaque: ['#6E7234', '#A9AD6A'], // olive
  Marikina: ['#A8632D', '#D08A4C'], // caramel
  Mandaluyong: ['#6B8A72', '#A3C2A9'], // sage
  'Las Piñas': ['#7A2E2E', '#C46E6E'], // burgundy
  Caloocan: ['#4B4F8A', '#9095CF'], // indigo
  Valenzuela: ['#5B3A29', '#A67658'], // cocoa
  Antipolo: ['#2F5A43', '#6FA587'], // forest
  Cainta: ['#3D7FB0', '#7FB5DD'], // sky
  Bacoor: ['#8B6A5C', '#BFA093'], // mocha
  Imus: ['#5F6B73', '#A3AEB5'], // steel
  'Santa Rosa': ['#A0457E', '#D484B6'], // magenta
};

/** A city's color for Browse by city: deep in light mode, soft in dark. */
export function cityColor(name: string, dark: boolean) {
  return CITY_COLORS[name as keyof typeof CITY_COLORS]?.[dark ? 1 : 0] ?? '#8B6A5C';
}
