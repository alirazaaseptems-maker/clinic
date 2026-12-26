import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { api, type Appointment, type Doctor } from '../api';
import { DayPicker, SlotPicker } from '../components/pickers';
import { Button, Card, Label, Notice } from '../components/ui';
import { dayLabel, time12, todayLocal, weekdayShort } from '../format';
import { colors, radius } from '../theme';

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function BookScreen({ onBooked }: { onBooked: () => void }) {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [date, setDate] = useState(todayLocal());
  const [startAt, setStartAt] = useState<string | null>(null);
  const [slotCount, setSlotCount] = useState<number | null>(null);
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);
  const [booked, setBooked] = useState<Appointment | null>(null);
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    api<Doctor[]>('/doctors').then(setDoctors).catch((e) => setMsg({ kind: 'error', text: e.message }));
  }, []);

  async function confirm() {
    if (!doctor || !startAt) return;
    setBusy(true);
    setMsg(null);
    try {
      setBooked(await api<Appointment>('/appointments', { method: 'POST', body: { doctorId: doctor.id, startAt, reason: reason || undefined } }));
    } catch (e) {
      setMsg({ kind: 'error', text: (e as Error).message });
      setStartAt(null);
      setRefresh((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }

  async function joinWaitlist() {
    if (!doctor) return;
    setBusy(true);
    setMsg(null);
    try {
      await api('/waitlist', { method: 'POST', body: { doctorId: doctor.id, date } });
      setMsg({ kind: 'success', text: "You're on the waitlist. If a slot opens we'll message you and hold it for 30 minutes." });
    } catch (e) {
      setMsg({ kind: 'error', text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  if (booked) {
    return (
      <ScrollView contentContainerStyle={styles.wrap}>
        <Text style={styles.h1}>You're booked</Text>
        <Card style={{ gap: 12 }}>
          <Notice kind="success" text="Your visit is confirmed. We've sent you a message too." />
          <View>
            <Label>Doctor</Label>
            <Text style={styles.strong}>Dr {booked.doctor.name}</Text>
            <Text style={styles.muted}>{booked.doctor.specialty}{booked.doctor.room ? ` · ${booked.doctor.room}` : ''}</Text>
          </View>
          <View>
            <Label>When</Label>
            <Text style={styles.strong}>{dayLabel(booked.startAt)}, {time12(booked.startAt)}</Text>
            <Text style={styles.muted}>Reference #{booked.id}</Text>
          </View>
          <Text style={styles.muted}>You'll get a reminder 24 hours and 1 hour before. If you can't make it, please cancel so someone else can have the slot.</Text>
          <Button title="See my visits" onPress={onBooked} />
          <Button kind="secondary" title="Book another" onPress={() => { setBooked(null); setStartAt(null); setReason(''); setRefresh((n) => n + 1); }} />
        </Card>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
      <Text style={styles.h1}>Book a visit</Text>
      {msg && <Notice kind={msg.kind} text={msg.text} onClose={() => setMsg(null)} />}

      <View>
        <Label>1. Choose a doctor</Label>
        <View style={{ gap: 8 }}>
          {doctors.map((d) => {
            const selected = doctor?.id === d.id;
            return (
              <Pressable
                key={d.id}
                onPress={() => { setDoctor(d); setStartAt(null); setDate(todayLocal()); setMsg(null); }}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={[styles.doctor, selected && styles.doctorSelected]}
              >
                <Text style={styles.strong}>Dr {d.name}</Text>
                <Text style={styles.muted}>{d.specialty}</Text>
                <Text style={styles.mutedSmall}>
                  {d.workingDays.map((w) => WD[w]).join(', ')} · {d.slotMinutes} min{d.feePkr ? ` · Rs ${d.feePkr}` : ''}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {doctor && (
        <View>
          <Label>2. Choose a day</Label>
          <DayPicker doctorId={doctor.id} value={date} refreshKey={refresh} onChange={(d) => { setDate(d); setStartAt(null); }} />
        </View>
      )}

      {doctor && (
        <Card style={{ gap: 10 }}>
          <Label>3. Choose a time on {weekdayShort(date)} {dayLabel(date).split(' ').slice(1).join(' ')}</Label>
          <SlotPicker doctorId={doctor.id} date={date} value={startAt} onChange={setStartAt} refreshKey={refresh} onLoaded={(s) => setSlotCount(s.length)} />
          {slotCount === 0 && (
            <View style={{ gap: 10 }}>
              <Text style={styles.muted}>No free times left on this day.</Text>
              <Button kind="secondary" title="Join the waitlist for this day" onPress={joinWaitlist} loading={busy} />
            </View>
          )}
        </Card>
      )}

      {doctor && startAt && (
        <Card style={{ gap: 12 }}>
          <Label>4. Confirm</Label>
          <Text style={styles.strong}>Dr {doctor.name}, {dayLabel(startAt)} at {time12(startAt)}</Text>
          <TextInput
            style={styles.input}
            value={reason}
            onChangeText={setReason}
            placeholder="Reason for visit (optional)"
            maxLength={255}
            accessibilityLabel="Reason for visit"
          />
          <Button title="Confirm booking" onPress={confirm} loading={busy} />
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 16, gap: 16, paddingBottom: 40 },
  h1: { fontSize: 24, fontWeight: '700', color: colors.text },
  strong: { fontWeight: '700', fontSize: 16, color: colors.text },
  muted: { color: colors.muted },
  mutedSmall: { color: colors.muted, fontSize: 13 },
  doctor: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius, padding: 14, gap: 2 },
  doctorSelected: { borderColor: colors.primary, borderWidth: 2, backgroundColor: colors.primarySoft },
  input: { minHeight: 48, borderWidth: 1, borderColor: '#B9C3BE', borderRadius: 8, paddingHorizontal: 12, fontSize: 16, color: colors.text },
});
