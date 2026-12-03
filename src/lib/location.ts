import * as Location from 'expo-location';
import { Alert, Linking } from 'react-native';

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
  { name: 'BGC, Taguig', latitude: 14.5176, longitude: 121.0509 },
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
