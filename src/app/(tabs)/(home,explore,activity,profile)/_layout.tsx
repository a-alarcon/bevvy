import { Stack } from 'expo-router';

// Each tab (Home, Explore, Activity, Profile) gets its own copy of this stack, so inner pages keep the tab bar
// and tapping the active tab again pops back to its first page.
export const unstable_settings = {
  anchor: 'index',
  explore: { anchor: 'explore' },
  activity: { anchor: 'activity' },
  profile: { anchor: 'profile' },
};

export default function TabStackLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen
        name="save/[id]"
        options={{ presentation: 'formSheet', sheetAllowedDetents: [0.65, 1], sheetGrabberVisible: true, sheetCornerRadius: 28 }}
      />
    </Stack>
  );
}
