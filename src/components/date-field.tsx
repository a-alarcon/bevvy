import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/pressable';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/theme';

/** 'YYYY-MM-DD' in the phone's own time zone (toISOString would shift it to UTC). */
export const toDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromDay = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** Date of a sip: the native picker, no later than today. value/onChange use 'YYYY-MM-DD'. */
export function DateField({ label, value, onChange }: { label: string; value: string; onChange: (day: string) => void }) {
  const theme = useTheme();
  const date = fromDay(value);
  const today = new Date();
  const pretty =
    value === toDay(today)
      ? 'Today'
      : date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

  return (
    <View style={styles.row}>
      <ThemedText style={{ fontWeight: '600' }}>{label}</ThemedText>
      {Platform.OS === 'ios' ? (
        <DateTimePicker
          value={date}
          mode="date"
          display="compact"
          maximumDate={today}
          accentColor={theme.text}
          onValueChange={(_, d) => onChange(toDay(d))}
        />
      ) : (
        <Pressable
          onPress={() =>
            DateTimePickerAndroid.open({ value: date, mode: 'date', maximumDate: today, onValueChange: (_, d) => onChange(toDay(d)) })
          }
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${pretty}. Tap to change`}
          style={[styles.button, { backgroundColor: theme.card, borderColor: theme.text + '33' }]}>
          <ThemedText type="small" style={{ opacity: 1 }}>
            {pretty}
          </ThemedText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  button: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8 },
});
