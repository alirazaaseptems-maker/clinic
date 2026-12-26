import { activeLang, t } from '../lang';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { api, type Day, type Slot } from '../api';
import { dayLabel, dayParts, time12, todayLocal } from '../format';
import { colors, radius } from '../theme';
import { Loading, Notice, T } from './ui';

/** Next 14 days. Starts on the first day with a free time, so nobody lands on an empty screen. */
export function DayPicker({ doctorId, value, onChange, refreshKey = 0 }: { doctorId: number; value: string | null; onChange: (d: string) => void; refreshKey?: number }) {
  const [days, setDays] = useState<Day[] | null | 'failed'>(null);
  const strip = useRef<ComponentRef<typeof ScrollView>>(null);
  const picked = useRef({ value, onChange });
  picked.current = { value, onChange };
  useEffect(() => {
    let old = false;
    api<Day[]>(`/doctors/${doctorId}/availability?from=${todayLocal()}&days=14`)
      .then((list) => {
        if (old) return;
        setDays(list);
        const first = list.find((d) => d.free > 0) ?? list.find((d) => d.working);
        if (!picked.current.value && first) picked.current.onChange(first.date);
      })
      .catch(() => { if (!old) setDays('failed'); });
    return () => { old = true; };
  }, [doctorId, refreshKey]);
  if (!days) return <Loading />;
  if (days === 'failed') return <Notice kind="error">{t("The days didn't load. Check your connection and choose the doctor again.")}</Notice>;
  const ur = activeLang() === 'ur';
  // Phones differ in how a sideways list starts in right-to-left. Laying it out
  // reversed and starting at the far end puts today on the right everywhere.
  return (
    <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} onContentSizeChange={() => { if (ur) strip.current?.scrollToEnd({ animated: false }); }} style={{ marginHorizontal: -18, direction: 'ltr' }} contentContainerStyle={{ gap: 8, paddingHorizontal: 18 }}>
      {(ur ? [...days].reverse() : days).map((d) => {
        const [wd, dd, mm] = dayParts(d.date);
        const on = d.date === value;
        const today = d.date === todayLocal();
        const note = d.away ? t('Away') : !d.working ? t('Off') : d.free ? t('{n} free', { n: d.free }) : today ? t('None left') : t('Full');
        const fg = on ? '#FFFFFF' : d.working ? colors.text : colors.muted;
        return (
          <Pressable key={d.date} disabled={!d.working} onPress={() => onChange(d.date)} accessibilityRole="button" accessibilityState={{ selected: on, disabled: !d.working }} accessibilityLabel={`${dayLabel(d.date)}, ${note}`} style={[styles.day, on && styles.on, !d.working && styles.off]}>
            <T kind="small" style={{ textAlign: 'center' }} color={on ? '#FFFFFF' : colors.muted}>{today ? t('Today') : wd}</T>
            <T kind="h2" color={fg}>{dd}</T>
            <T kind="small" color={on ? '#FFFFFF' : colors.muted}>{mm}</T>
            <T kind="small" color={on ? '#FFFFFF' : d.free ? colors.ok : d.working ? '#5C3D00' : colors.muted}>{note}</T>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Free times for one day. Taken times are never shown. */
export function SlotPicker({ doctorId, date, value, onChange, refreshKey = 0, onLoaded }: { doctorId: number; date: string; value: string | null; onChange: (s: string) => void; refreshKey?: number; onLoaded?: (s: Slot[]) => void }) {
  const key = `${doctorId}|${date}|${refreshKey}`;
  const [loaded, setLoaded] = useState<{ key: string; slots: Slot[] | null } | null>(null);
  useEffect(() => {
    let old = false;
    api<Slot[]>(`/doctors/${doctorId}/slots?date=${date}`)
      .then((slots) => {
        if (old) return;
        setLoaded({ key, slots });
        onLoaded?.(slots);
      })
      .catch(() => { if (!old) setLoaded({ key, slots: null }); });
    return () => { old = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (loaded?.key !== key) return <Loading />;
  if (!loaded.slots) return <Notice kind="error">{t("The times didn't load. Check your connection and pick the day again.")}</Notice>;
  const hour = (s: Slot) => Number(s.startAt.slice(11, 13));
  const groups: [string, Slot[]][] = [
    [t('Morning'), loaded.slots.filter((s) => hour(s) < 12)],
    [t('Afternoon'), loaded.slots.filter((s) => hour(s) >= 12 && hour(s) < 17)],
    [t('Evening'), loaded.slots.filter((s) => hour(s) >= 17)],
  ];
  return (
    <View style={{ gap: 14 }}>
      {groups.filter(([, list]) => list.length).map(([label, list]) => (
        <View key={label} style={{ gap: 8 }}>
          <T kind="strong" color={colors.muted}>{label}</T>
          <View style={styles.slots}>
            {list.map((s) => {
              const on = value === s.startAt;
              return (
                <Pressable key={s.startAt} onPress={() => onChange(s.startAt)} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.slot, activeLang() === 'ur' && { flexBasis: '48%' }, on && styles.on]}>
                  <T kind="strong" color={on ? '#FFFFFF' : colors.text}>{time12(s.startAt)}</T>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  day: { width: 80, paddingVertical: 9, alignItems: 'center', borderWidth: 1, borderColor: colors.lineStrong, borderRadius: 14, backgroundColor: colors.surface },
  on: { backgroundColor: colors.primary, borderColor: colors.primary },
  off: { backgroundColor: 'transparent', borderColor: colors.line },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slot: { flexBasis: '31%', paddingHorizontal: 2, minHeight: 50, borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
});
