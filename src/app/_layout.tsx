import { Roboto_400Regular } from '@expo-google-fonts/roboto/400Regular';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { Appearance } from 'react-native';

import { DialogHost } from '@/components/dialogs';
import { Intro } from '@/components/intro';
import { OfflineBanner } from '@/components/offline-banner';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { refreshProfile, useProfile } from '@/hooks/use-profile';
import { useSession } from '@/hooks/use-session';
import { savedAppearance } from '@/lib/appearance';
import { dark, light } from '@/theme';

// Navigation backgrounds use the Bevvy bg so screen transitions don't flash white or black.
const navLight = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: light.bg, card: light.card, text: light.text, primary: light.primary },
};
const navDark = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: dark.bg, card: dark.card, text: dark.text, primary: dark.primary },
};

// Keep the native splash up until the first draw; the Intro then covers loading, so sign-in doesn't flash.
SplashScreen.preventAutoHideAsync();
// Apply the Light/Dark/System choice from Settings > Preferences before the first screen draws.
Appearance.setColorScheme(savedAppearance());

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const session = useSession();
  const { userId, profile } = useProfile();
  const [fontsLoaded, fontError] = useFonts({ Roboto_400Regular }); // Roboto is only for the Google Maps credit
  const sessionUserId = session?.user.id;
  const [intro, setIntro] = useState(true); // the launch animation, once per cold start

  useEffect(() => {
    if (sessionUserId) refreshProfile();
  }, [sessionUserId]);

  const profileLoading = !!sessionUserId && userId !== sessionUserId;
  const loading = session === undefined || profileLoading || (!fontsLoaded && !fontError);
  const needsSetup = !!session && !profile?.username;
  const needsOnboarding = !!session && !needsSetup && profile?.onboarded === false;

  useEffect(() => {
    SplashScreen.hideAsync(); // the Intro (same look, with its wave) takes over from here
  }, []);

  return (
    <ThemeProvider value={colorScheme === 'dark' ? navDark : navLight}>
      {!loading && (
        <>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Protected guard={!!session && !needsSetup && !needsOnboarding}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="stamp/[id]" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
              <Stack.Screen name="logged/[id]" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
              <Stack.Screen name="share" options={{ presentation: 'modal' }} />
              <Stack.Screen name="report" options={{ presentation: 'modal' }} />
              <Stack.Screen name="bug-report" options={{ presentation: 'modal' }} />
              <Stack.Screen name="delete-account" options={{ presentation: 'modal' }} />
            </Stack.Protected>
            <Stack.Protected guard={needsSetup}>
              <Stack.Screen name="setup-profile" />
            </Stack.Protected>
            <Stack.Protected guard={needsOnboarding}>
              <Stack.Screen name="onboarding" />
            </Stack.Protected>
            <Stack.Protected guard={!session}>
              <Stack.Screen name="sign-in" />
            </Stack.Protected>
          </Stack>
          <OfflineBanner />
          <DialogHost />
        </>
      )}
      {intro && <Intro ready={!loading} onDone={() => setIntro(false)} />}
    </ThemeProvider>
  );
}
