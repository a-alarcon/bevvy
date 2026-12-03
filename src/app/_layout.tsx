import { Roboto_400Regular } from '@expo-google-fonts/roboto/400Regular';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Appearance } from 'react-native';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { refreshProfile, useProfile } from '@/hooks/use-profile';
import { useSession } from '@/hooks/use-session';
import { savedAppearance } from '@/lib/appearance';
import { dark, light } from '@/theme';

// Navigation backgrounds use the Bevvy bg so screen transitions don't flash white or black.
const navLight = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: light.bg, card: light.card, text: light.text, primary: light.primary } };
const navDark = { ...DarkTheme, colors: { ...DarkTheme.colors, background: dark.bg, card: dark.card, text: dark.text, primary: dark.primary } };

// Keep the splash up until we know whether a saved session exists, so sign-in doesn't flash.
SplashScreen.preventAutoHideAsync();
// Apply the Light/Dark/System choice from Settings > Preferences before the first screen draws.
Appearance.setColorScheme(savedAppearance());

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const session = useSession();
  const { userId, profile } = useProfile();
  const [fontsLoaded, fontError] = useFonts({ Roboto_400Regular }); // Roboto is only for the Google Maps credit
  const sessionUserId = session?.user.id;

  useEffect(() => {
    if (sessionUserId) refreshProfile();
  }, [sessionUserId]);

  const profileLoading = !!sessionUserId && userId !== sessionUserId;
  const loading = session === undefined || profileLoading || (!fontsLoaded && !fontError);
  const needsSetup = !!session && !profile?.username;

  useEffect(() => {
    if (!loading) SplashScreen.hideAsync();
  }, [loading]);

  if (loading) return null;

  return (
    <ThemeProvider value={colorScheme === 'dark' ? navDark : navLight}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={!!session && !needsSetup}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="cafe/[id]" />
          <Stack.Screen name="cafe/reviews/[id]" />
          <Stack.Screen name="edit-profile" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="preferences" />
          <Stack.Screen name="user/[id]" />
          <Stack.Screen name="follows/[id]" />
          <Stack.Screen name="sip/[id]" />
          <Stack.Screen name="sip/edit/[id]" />
          <Stack.Screen name="sip/comments/[id]" />
          <Stack.Screen name="favorites/[id]" />
          <Stack.Screen name="visits/[id]" />
          <Stack.Screen name="taste/[id]" />
          <Stack.Screen name="suggest" />
          <Stack.Screen name="lists/[id]" />
          <Stack.Screen name="list/[id]" />
          <Stack.Screen name="list/edit" />
          <Stack.Screen name="bookmarks" />
          <Stack.Screen
            name="save/[id]"
            options={{ presentation: 'formSheet', sheetAllowedDetents: [0.65, 1], sheetGrabberVisible: true, sheetCornerRadius: 28 }}
          />
          <Stack.Screen name="stamp/[id]" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        </Stack.Protected>
        <Stack.Protected guard={needsSetup}>
          <Stack.Screen name="setup-profile" />
        </Stack.Protected>
        <Stack.Protected guard={!session}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}
