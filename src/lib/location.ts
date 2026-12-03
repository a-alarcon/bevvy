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
