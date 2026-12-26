import { useCallback, useEffect, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, type Appointment, type WaitlistEntry } from '../api';
import { DayPicker, SlotPicker } from '../components/pickers';
import { Button, Card, Notice } from '../components/ui';
import { dayLabel, minutesLeft, relativeDay, STATUS_LABEL, time12 } from '../format';
import { colors } from '../theme';

export function VisitsScreen() {
  const [data, setData] = useState<{ upcoming: Appointment[]; past: Appointment[] } | null>(null);
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);
  const [msg, setMsg] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);
  const [moving, setMoving] = useState<Appointment | null>(null);
  const [moveDate, setMoveDate] = useState('');
  const [moveTo, setMoveTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [mine, wl] = await Promise.all([
        api<{ upcoming: Appointment[]; past: Appointment[] }>('/appointments/mine'),
        api<WaitlistEntry[]>('/waitlist/mine'),
      ]);
      setData(mine);
      setWaitlist(wl);
    } catch (e) {
      setMsg({ kind: 'error', text: (e as Error).message });
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, [load]);

  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      setMsg({ kind: 'success', text: ok });
    } catch (e) {
      setMsg({ kind: 'error', text: (e as Error).message });
    } finally {
      setBusy(false);
      load();
    }
  }

  function cancel(a: Appointment) {
    Alert.alert('Cancel this visit?', `Dr ${a.doctor.name}, ${dayLabel(a.startAt)} at ${time12(a.startAt)}`, [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Cancel visit', style: 'destructive', onPress: () => run(() => api(`/appointments/${a.id}/cancel`, { method: 'PATCH' }), 'Visit cancelled. Thanks for letting us know.') },
    ]);
  }

  const offers = waitlist.filter((w) => w.status === 'offered');
  const waiting = waitlist.filter((w) => w.status === 'waiting');

  return (
    <ScrollView
      contentContainerStyle={styles.wrap}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
    >
      <Text style={styles.h1}>My visits</Text>
      {msg && <Notice kind={msg.kind} text={msg.text} onClose={() => setMsg(null)} />}

      {offers.map((o) => (
        <Card key={o.id} style={{ gap: 10, borderColor: '#E8C27A', borderWidth: 2, backgroundColor: colors.warnSoft }}>
          <Text style={styles.h2}>A slot opened up for you</Text>
          <Text style={{ color: colors.text }}>
            Dr {o.doctor.name}, {dayLabel(o.offeredStartAt!)} at {time12(o.offeredStartAt!)}. Held for you for {minutesLeft(o.offerExpiresAt!)} more minutes.
          </Text>
          <Button title="Take this slot" loading={busy} onPress={() => run(() => api(`/waitlist/${o.id}/accept`, { method: 'POST' }), 'Booked! The slot is yours.')} />
          <Button kind="secondary" title="No thanks" disabled={busy} onPress={() => run(() => api(`/waitlist/${o.id}/decline`, { method: 'POST' }), "No problem, we've offered it to the next person.")} />
        </Card>
      ))}

      {moving && (
        <Card style={{ gap: 12 }}>
          <Text style={styles.h2}>Move your visit with Dr {moving.doctor.name}</Text>
          <Text style={styles.muted}>Now: {dayLabel(moving.startAt)} at {time12(moving.startAt)}</Text>
          <DayPicker doctorId={moving.doctor.id} value={moveDate} onChange={(d) => { setMoveDate(d); setMoveTo(null); }} />
          <SlotPicker doctorId={moving.doctor.id} date={moveDate} value={moveTo} onChange={setMoveTo} />
          <Button
            title={moveTo ? `Move to ${dayLabel(moveTo)}, ${time12(moveTo)}` : 'Pick a new time'}
            disabled={!moveTo}
            loading={busy}
            onPress={() =>
              run(() => api(`/appointments/${moving.id}/reschedule`, { method: 'PATCH', body: { startAt: moveTo } }), `Moved to ${dayLabel(moveTo!)} at ${time12(moveTo!)}.`).then(() => setMoving(null))
            }
          />
          <Button kind="ghost" title="Close" onPress={() => setMoving(null)} />
        </Card>
      )}

      <Card>
        <Text style={[styles.h2, { marginBottom: 6 }]}>Coming up</Text>
        {!data ? (
          <Text style={styles.muted}>Loading…</Text>
        ) : data.upcoming.length === 0 ? (
          <Text style={styles.muted}>No upcoming visits.</Text>
        ) : (
          data.upcoming.map((a) => (
            <View key={a.id} style={styles.row}>
              <Text style={styles.strong}>{relativeDay(a.startAt)}, {time12(a.startAt)}</Text>
              <Text style={styles.muted}>Dr {a.doctor.name} · {a.doctor.specialty}{a.doctor.room ? ` · ${a.doctor.room}` : ''} · Ref #{a.id}</Text>
              <View style={styles.actions}>
                <Button kind="secondary" title="Change time" style={{ flex: 1 }} onPress={() => { setMoving(a); setMoveDate(a.startAt.slice(0, 10)); setMoveTo(null); }} />
                <Button kind="danger" title="Cancel" style={{ flex: 1 }} disabled={busy} onPress={() => cancel(a)} />
              </View>
            </View>
          ))
        )}
      </Card>

      {waiting.length > 0 && (
        <Card>
          <Text style={[styles.h2, { marginBottom: 6 }]}>On the waitlist</Text>
          {waiting.map((w) => (
            <View key={w.id} style={styles.row}>
              <Text style={styles.strong}>Dr {w.doctor.name}, {dayLabel(w.date)}</Text>
              <Text style={styles.muted}>We'll message you if a slot opens that day.</Text>
              <Button kind="secondary" title="Leave waitlist" disabled={busy} onPress={() => run(() => api(`/waitlist/${w.id}`, { method: 'DELETE' }), "You've left the waitlist.")} />
            </View>
          ))}
        </Card>
      )}

      {data && data.past.length > 0 && (
        <Card>
          <Text style={[styles.h2, { marginBottom: 6 }]}>Past and cancelled</Text>
          {data.past.map((a) => (
            <View key={a.id} style={[styles.row, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.strong}>{dayLabel(a.startAt)}, {time12(a.startAt)}</Text>
                <Text style={styles.muted}>Dr {a.doctor.name}</Text>
              </View>
              <Text style={styles.badge}>{STATUS_LABEL[a.status]}</Text>
            </View>
          ))}
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 16, gap: 16, paddingBottom: 40 },
  h1: { fontSize: 24, fontWeight: '700', color: colors.text },
  h2: { fontSize: 17, fontWeight: '700', color: colors.text },
  strong: { fontWeight: '700', fontSize: 15, color: colors.text },
  muted: { color: colors.muted },
  row: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border, gap: 6 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  badge: { backgroundColor: colors.surface2, color: colors.muted, fontWeight: '700', fontSize: 12, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, overflow: 'hidden' },
});
