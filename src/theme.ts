import { Platform, StyleSheet } from 'react-native';

import { useColorScheme } from '@/hooks/use-color-scheme';

// Tokens from BEVVY_DESIGN.md. Primary button = espresso in light, cream in dark (same as text).
// Light: a white page with soft warm-grey cards and pills (beige felt heavy); paper (fields, form cards) a step deeper.
export const light = {
  bg: '#FFFFFF',
  card: '#F5F3F1',
  paper: '#EFECE9',
  text: '#3A1612',
  pink: '#D98595',
  star: '#C98A2E',
  error: '#B3432F',
  primary: '#3A1612',
  onPrimary: '#FBF6EC',
  onDrink: '#FFFDF7', // text on drink colors, pink and error fills
  drink: {
    matcha: '#4E6A37',
    ube: '#8D6B93',
    hojicha: '#5B3A29',
    coffee: '#A8632D',
    milkTea: '#B98E6A',
    fruitTea: '#D9785F',
    chocolate: '#6B4532',
    strawberry: '#C9566E',
    seaSalt: '#4F8C8A',
    coldBrew: '#3F4E63',
    horchata: '#B8976B',
    frappe: '#5B8DB8',
    soda: '#3E9C8F',
  },
};

export type Theme = typeof light;

export const dark: Theme = {
  bg: '#1B100D',
  card: '#2A1A15',
  paper: '#33211B',
  text: '#F3E8D6',
  pink: '#E8A0AE',
  star: '#E2A94B',
  error: '#E5715C',
  primary: '#F3E8D6',
  onPrimary: '#2A1A15',
  onDrink: '#1B100D', // dark-mode drink colors are light, so dark text reads better
  drink: {
    matcha: '#8FAE6B',
    ube: '#B491BA',
    hojicha: '#A67658',
    coffee: '#D08A4C',
    milkTea: '#CDA583',
    fruitTea: '#EA8B72',
    chocolate: '#A87B62',
    strawberry: '#E8869A',
    seaSalt: '#7FBDBA',
    coldBrew: '#8394AD',
    horchata: '#DCC29E',
    frappe: '#8DB6DA',
    soda: '#6FCBBE',
  },
};

/** Side margin for anything floating over a map, so it lines up with the floating iOS tab bar and the top controls. */
export const FLOAT_INSET = 20;

// shortcut: system fonts (New York / Georgia / Android serif), swap for a bundled font once one is chosen.
export const fonts = {
  serif: Platform.select({ ios: 'ui-serif', web: 'Georgia, serif', default: 'serif' }),
  sans: Platform.select({ ios: 'system-ui', web: 'system-ui, sans-serif', default: 'sans-serif' }),
};

// Settings > Appearance will call Appearance.setColorScheme('light' | 'dark' | 'auto'),
// which useColorScheme() already follows, so no extra state is needed here.
export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

/**
 * A card that floats on the page, for Home and Profile: white with a soft shadow and a faint edge in light mode
 * (beige felt heavy there), the usual card color in dark mode.
 */
export function useRaised() {
  const theme = useTheme();
  return theme === dark
    ? { backgroundColor: theme.card }
    : {
        backgroundColor: theme.bg,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: theme.text + '14',
        boxShadow: '0 1px 6px rgba(58, 22, 18, 0.07)',
      };
}
