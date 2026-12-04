import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { CalendarDays, Clock } from 'lucide-react-native';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { radius } from '@/constants/theme';
import { useTheme } from '@/context/app';
import { formatShortDate, formatTime } from '@/lib/dates';

import { Txt } from './Txt';

/** Date + time selector: native compact picker on iOS, dialogs on Android. */
export function DateTimeField({ value, onChange }: { value: Date; onChange: (d: Date) => void }) {
  const t = useTheme();

  if (Platform.OS === 'ios') {
    return (
      <View style={styles.row}>
        <View style={[styles.box, { backgroundColor: t.surface, borderColor: t.line }]}>
          <DateTimePicker
            value={value}
            mode="date"
            display="compact"
            maximumDate={new Date(2100, 0, 1)}
            accentColor={t.accent}
            onValueChange={(_e, d) => onChange(new Date(d.getFullYear(), d.getMonth(), d.getDate(), value.getHours(), value.getMinutes()))}
          />
        </View>
        <View style={[styles.box, { backgroundColor: t.surface, borderColor: t.line }]}>
          <DateTimePicker
            value={value}
            mode="time"
            display="compact"
            accentColor={t.accent}
            onValueChange={(_e, d) => onChange(new Date(value.getFullYear(), value.getMonth(), value.getDate(), d.getHours(), d.getMinutes()))}
          />
        </View>
      </View>
    );
  }

  const open = (mode: 'date' | 'time') =>
    DateTimePickerAndroid.open({
      value,
      mode,
      onValueChange: (_e, d) => {
        if (mode === 'date') onChange(new Date(d.getFullYear(), d.getMonth(), d.getDate(), value.getHours(), value.getMinutes()));
        else onChange(new Date(value.getFullYear(), value.getMonth(), value.getDate(), d.getHours(), d.getMinutes()));
      },
    });

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Date, ${formatShortDate(value)}. Change`}
        onPress={() => open('date')}
        style={[styles.box, styles.btn, { backgroundColor: t.surface, borderColor: t.line }]}>
        <CalendarDays size={18} color={t.inkSoft} />
        <Txt v="bodyStrong">{formatShortDate(value)}</Txt>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Time, ${formatTime(value)}. Change`}
        onPress={() => open('time')}
        style={[styles.box, styles.btn, { backgroundColor: t.surface, borderColor: t.line }]}>
        <Clock size={18} color={t.inkSoft} />
        <Txt v="bodyStrong">{formatTime(value)}</Txt>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  box: { flex: 1, borderRadius: radius.md, borderWidth: 1, minHeight: 50, alignItems: 'center', justifyContent: 'center' },
  btn: { flexDirection: 'row', gap: 8, paddingHorizontal: 12 },
});
