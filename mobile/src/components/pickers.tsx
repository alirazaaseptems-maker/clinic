import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, type Day, type Slot } from '../api';
import { dayLabel, time12, todayLocal } from '../format';
import { colors, radius } from '../theme';

/** Next 14 days, each with how many slots are free. */
export function DayPicker({ doctorId, value, onChange, refreshKey }: { doctorId: number; value: string; onChange: (d: string) => void; refreshKey?: number }) {
  const [days, setDays] = useState<Day[]>([]);
  useEffect(() => {
    api<Day[]>(`/doctors/${doctorId}/availability?from=${todayLocal()}&days=14`).then(setDays).catch(() => setDays([]));
  }, [doctorId, refreshKey]);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
      {days.map((d) => {
        const [wd, dd, mm] = dayLabel(d.date).split(' ');
        const selected = d.date === value;
        const note = !d.working ? 'Off' : d.free === 0 ? (d.date === todayLocal() ? 'None left' : 'Full') : `${d.free} free`;
        return (
          <Pressable
            key={d.date}
            disabled={!d.working}
            onPress={() => onChange(d.date)}
            accessibilityRole="button"
            accessibilityState={{ selected, disabled: !d.working }}
            accessibilityLabel={`${dayLabel(d.date)}, ${note}`}
            style={[styles.day, selected && styles.daySelected, !d.working && styles.dayOff]}
          >
            <Text style={[styles.dayWd, selected && styles.onPrimary]}>{wd}</Text>
            <Text style={[styles.dayDate, selected && styles.onPrimary]}>{dd} {mm}</Text>
            <Text style={[styles.dayFree, selected && styles.onPrimary, d.working && d.free === 0 && !selected && { color: colors.warn }, !d.working && { color: colors.muted }]}>{note}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Free slots for one day. Taken slots are never shown. */
export function SlotPicker({
  doctorId,
  date,
  value,
  onChange,
  refreshKey,
  onLoaded,
}: {
  doctorId: number;
  date: string;
  value: string | null;
  onChange: (s: string) => void;
  refreshKey?: number;
  onLoaded?: (s: Slot[]) => void;
}) {
  const key = `${doctorId}|${date}|${refreshKey ?? 0}`;
  const [loaded, setLoaded] = useState<{ key: string; slots: Slot[] } | null>(null);
  useEffect(() => {
    api<Slot[]>(`/doctors/${doctorId}/slots?date=${date}`)
      .then((s) => {
        setLoaded({ key, slots: s });
        onLoaded?.(s);
      })
      .catch(() => setLoaded({ key, slots: [] }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const slots = loaded?.key === key ? loaded.slots : null;
  if (!slots) return <ActivityIndicator color={colors.primary} style={{ marginVertical: 12 }} />;
  return (
    <View style={styles.slots}>
      {slots.map((s) => {
        const selected = value === s.startAt;
        return (
          <Pressable
            key={s.startAt}
            onPress={() => onChange(s.startAt)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={[styles.slot, selected && styles.slotSelected]}
          >
            <Text style={[styles.slotText, selected && styles.onPrimary]}>{time12(s.startAt)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  day: { width: 82, paddingVertical: 10, alignItems: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: radius, backgroundColor: colors.surface, gap: 2 },
  daySelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  dayOff: { backgroundColor: colors.surface2 },
  dayWd: { fontSize: 12, fontWeight: '700', color: colors.text },
  dayDate: { fontWeight: '700', color: colors.text },
  dayFree: { fontSize: 12, color: colors.ok },
  onPrimary: { color: colors.onPrimary },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slot: { width: '31%', minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  slotSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  slotText: { fontWeight: '700', color: colors.text },
});
