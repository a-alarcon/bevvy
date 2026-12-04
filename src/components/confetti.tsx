import { StyleSheet, useWindowDimensions } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { useTheme } from '@/theme';

const PIECES = 28;

/**
 * One slow fall of paper bits over the screen (stamp collected, design p.39). Plays once, never blocks taps,
 * and is left out when Reduce Motion is on.
 */
export function Confetti() {
  const theme = useTheme();
  const { height } = useWindowDimensions();
  const reduced = useReducedMotion();
  if (reduced) return null;

  const colors = [theme.pink, theme.primary, theme.star, theme.text + '55'];
  return (
    <Animated.View pointerEvents="none" style={StyleSheet.absoluteFill} accessible={false}>
      {Array.from({ length: PIECES }, (_, i) => {
        // Spread from the index instead of Math.random, so a re-render doesn't reshuffle the pieces mid-fall.
        const left = (i * 37) % 100;
        const drift = ((i * 53) % 60) - 30;
        const spin = ((i * 71) % 360) + 180;
        return (
          <Animated.View
            key={i}
            style={[
              styles.piece,
              {
                left: `${left}%`,
                width: i % 3 ? 7 : 10,
                height: i % 3 ? 12 : 6,
                backgroundColor: colors[i % colors.length],
                animationName: {
                  from: { opacity: 1, transform: [{ translateY: -20 }, { translateX: 0 }, { rotate: '0deg' }] },
                  '80%': { opacity: 1 },
                  to: { opacity: 0, transform: [{ translateY: height * 0.85 }, { translateX: drift }, { rotate: `${spin}deg` }] },
                },
                animationDuration: `${2600 + ((i * 97) % 1200)}ms`,
                animationDelay: `${(i * 41) % 500}ms`,
                animationTimingFunction: 'ease-in',
                animationFillMode: 'both',
              },
            ]}
          />
        );
      })}
    </Animated.View>
  );
}

const styles = StyleSheet.create({ piece: { position: 'absolute', top: 0, borderRadius: 2 } });
