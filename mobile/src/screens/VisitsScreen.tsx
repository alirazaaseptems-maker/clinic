import { list, t, tx } from '../lang';
import { useState } from 'react';
import { View } from 'react-native';
import { api, type MyVisit, type MyVisits, type QueuePlace, type WaitlistEntry } from '../api';
import { DayPicker, SlotPicker } from '../components/pickers';
import { Token } from '../components/Token';
import { OfferCard, TurnCard } from '../components/TurnCard';
import { Button, Card, ConfirmSheet, Empty, Loading, Notice, Page, Rich, Segmented, Sheet, T, Typed } from '../components/ui';
import { dayLabel, longDay, nowLocal, relativeDay, STATUS_LABEL, time12 } from '../format';
import { colors } from '../theme';
import { useLive } from '../useLive';

function MoveSheet({ visit, onClose, onMoved }: { visit: MyVisit; onClose: () => void; onMoved: (text: string) => void }) {
  const [date, setDate] = useState<string | null>(visit.startAt.slice(0, 10));
  const [to, setTo] = useState<string | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  async function move() {
    if (!to) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/appointments/${visit.id}/reschedule`, { method: 'PATCH', body: { startAt: to } });
      onMoved(t('Moved to {day} at {time}', { day: longDay(to), time: time12(to) }));
      onClose();
    } catch (e) {
      setError((e as Error).message);
      setTo(null);
      setRefresh((n) => n + 1);
      setBusy(false);
    }
  }
  return (
    <Sheet title={t('Change the time')} onClose={onClose} footer={<Button title={to ? t('Move to {day}, {time}', { day: dayLabel(to), time: time12(to) }) : t('Pick a new time')} disabled={!to} loading={busy} onPress={move} />}>
      <Rich text={t('Now: **{day} at {time}** with Dr {doctor}. This time is kept until you confirm a new one.', { day: longDay(visit.startAt), time: time12(visit.startAt), doctor: visit.doctor.name })} />
      <DayPicker doctorId={visit.doctor.id} value={date} refreshKey={refresh} onChange={(d) => { setDate(d); setTo(null); }} />
      {date && <SlotPicker doctorId={visit.doctor.id} date={date} value={to} onChange={setTo} refreshKey={refresh} onLoaded={(s) => setCount(s.length)} />}
      {count === 0 && <Notice kind="info">{t('No free times on this day. Try another one.')}</Notice>}
      {error && <Notice kind="error">{error}</Notice>}
    </Sheet>
  );
}

const withWhom = (v: MyVisit) => (v.patient.bookedBy ? t('{name} with Dr {doctor}', { name: v.patient.name, doctor: v.doctor.name }) : t('Dr {doctor}', { doctor: v.doctor.name }));

export function VisitsScreen({ onBook }: { onBook: (doctorId?: number, memberId?: number | null) => void }) {
  const visits = useLive<MyVisits>('/appointments/mine', 15);
  const queue = useLive<QueuePlace[]>('/queue/mine', 8);
  const waitlist = useLive<WaitlistEntry[]>('/waitlist/mine', 15);
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const [msg, setMsg] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);
  const [moving, setMoving] = useState<MyVisit | null>(null);
  const [cancelling, setCancelling] = useState<MyVisit | null>(null);
  const reload = () => Promise.all([visits.reload(), queue.reload(), waitlist.reload()]);

  async function run(fn: () => Promise<unknown>, done: string) {
    setMsg(null);
    try {
      await fn();
      setMsg({ kind: 'success', text: done });
    } catch (e) {
      setMsg({ kind: 'error', text: (e as Error).message });
    }
    reload();
  }
  const data = visits.data;
  const inClinic = (queue.data ?? []).filter((q) => q.appointment.status !== 'booked');
  const upcoming = (data?.upcoming ?? []).filter((v) => v.status === 'booked');
  const offers = (waitlist.data ?? []).filter((w) => w.status === 'offered');
  const waiting = (waitlist.data ?? []).filter((w) => w.status === 'waiting');

  return (
    <Page title={t('My visits')} onRefresh={reload}>
      <Segmented value={tab} onChange={setTab} options={[['upcoming', t('Coming up')], ['past', t('Past')]]} />
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      {visits.error && <Notice kind="error">{visits.error}</Notice>}
      {!data ? (!visits.error && <Loading />) : tab === 'upcoming' ? (
        <>
          {offers.map((o) => <OfferCard key={o.id} entry={o} onDone={reload} />)}
          {inClinic.map((p) => <TurnCard key={p.appointment.id} place={p} />)}
          {!offers.length && !inClinic.length && !upcoming.length && !waiting.length && (
            <Card><Empty title={t('No visits booked')}><Button title={t('Book a visit')} onPress={() => onBook()} /></Empty></Card>
          )}
          {upcoming.map((v) => (
            <Card key={v.id} style={{ gap: 14 }}>
              <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
                <Token no={v.tokenNo} />
                <View style={{ flex: 1 }}>
                  <T kind="h3">{t('{day} at {time}', { day: relativeDay(v.startAt), time: time12(v.startAt) })}</T>
                  <T color={colors.muted}>{list(withWhom(v), v.doctor.room)}</T>
                </View>
              </View>
              {v.startAt <= nowLocal() ? <T color={colors.muted}>{t("This time has started. If you're on your way, call the clinic.")}</T> : (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button title={t('Change time')} kind="secondary" style={{ flex: 1, minHeight: 46 }} onPress={() => { setMsg(null); setMoving(v); }} />
                  <Button title={t('Cancel')} kind="plain" style={{ minHeight: 46 }} onPress={() => { setMsg(null); setCancelling(v); }} />
                </View>
              )}
            </Card>
          ))}
          {waiting.map((w) => (
            <Card key={w.id} style={{ gap: 12 }}>
              <View>
                <T kind="h3">{t('Waitlist for {day}', { day: longDay(w.date) })}</T>
                <T color={colors.muted}>{t("{name} with Dr {doctor}. We'll message you if a time opens.", { name: w.patient.name, doctor: w.doctor.name })}</T>
              </View>
              <Button title={t('Leave the waitlist')} kind="secondary" style={{ minHeight: 46 }} onPress={() => run(() => api(`/waitlist/${w.id}`, { method: 'DELETE' }), t("You've left the waitlist"))} />
            </Card>
          ))}
        </>
      ) : data.past.length === 0 ? <Card><Empty title={t('No past visits yet')}>{t("After a visit, the doctor's advice shows here.")}</Empty></Card> : data.past.map((v) => (
        <Card key={v.id} style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <T kind="h3">{dayLabel(v.startAt)} {v.startAt.slice(0, 4)}</T>
              <T color={colors.muted}>{list(withWhom(v), v.reason?.toLowerCase())}</T>
            </View>
            <T kind="strong" color={v.status === 'completed' ? colors.ok : v.status === 'no_show' ? colors.danger : colors.muted}>{v.status === 'booked' ? t('Not recorded') : tx(STATUS_LABEL[v.status])}</T>
          </View>
          {v.advice && <View style={{ backgroundColor: colors.primarySoft, borderRadius: 12, padding: 14, gap: 4 }}><T kind="strong">{t("Doctor's advice")}</T><Typed>{v.advice}</Typed></View>}
          {v.followUpDate && <View style={{ gap: 8 }}><Rich text={t('Follow-up around **{day}**.', { day: longDay(v.followUpDate) })} /><Button title={t('Book the follow-up')} kind="secondary" style={{ minHeight: 46 }} onPress={() => onBook(v.doctor.id, v.patient.familyMemberId)} /></View>}
        </Card>
      ))}
      {cancelling && (
        <ConfirmSheet
          title={t('Cancel this visit?')}
          body={t('{name} with Dr {doctor}, {day} at {time}. Someone else will be able to take this time.', { name: cancelling.patient.name, doctor: cancelling.doctor.name, day: longDay(cancelling.startAt), time: time12(cancelling.startAt) })}
          yes={t('Cancel visit')} no={t('Keep it')} onClose={() => setCancelling(null)}
          onYes={() => run(() => api(`/appointments/${cancelling.id}/cancel`, { method: 'PATCH' }), t('Visit cancelled'))}
        />
      )}
      {moving && <MoveSheet visit={moving} onClose={() => setMoving(null)} onMoved={(text) => { setMsg({ kind: 'success', text }); reload(); }} />}
    </Page>
  );
}
