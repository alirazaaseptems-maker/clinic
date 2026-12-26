import { list, t, tx } from '../lang';
import { Plus } from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { api, type Appointment, type Doctor, type FamilyMember } from '../api';
import { useAuth } from '../auth';
import { DayPicker, SlotPicker } from '../components/pickers';
import { AddFamilySheet } from '../components/PersonForm';
import { Slip } from '../components/Token';
import { Button, Card, Chip, Empty, Field, Loading, Notice, Page, Rich, T } from '../components/ui';
import { daysLine, longDay, rs, time12 } from '../format';
import { colors } from '../theme';
import { useLive } from '../useLive';

const Step = ({ title, children }: { title: string; children: ReactNode }) => <View style={{ gap: 10 }}><T kind="h2">{title}</T>{children}</View>;

export function BookScreen({ start, onDone }: { start: { doctorId?: number; memberId?: number | null }; onDone: () => void }) {
  const { user } = useAuth();
  const doctors = useLive<Doctor[]>('/doctors', 0);
  const family = useLive<FamilyMember[]>('/family', 0);
  const [memberId, setMemberId] = useState<number | null>(start.memberId ?? null);
  const [doctorId, setDoctorId] = useState<number | null>(start.doctorId ?? null);
  const [date, setDate] = useState<string | null>(null);
  const [startAt, setStartAt] = useState<string | null>(null);
  const [count, setCount] = useState<{ key: string; n: number } | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [booked, setBooked] = useState<Appointment | null>(null);
  const [waiting, setWaiting] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const doctor = doctors.data?.find((d) => d.id === doctorId) ?? null;
  const member = family.data?.find((m) => m.id === memberId) ?? null;
  const dayKey = `${doctorId}|${date}`;
  const full = count?.key === dayKey && count.n === 0;
  const who = memberId ? { familyMemberId: memberId } : {};

  // Once a time is picked, bring the confirm button into view.
  useEffect(() => {
    if (!startAt) return;
    const t = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 80);
    return () => clearTimeout(t);
  }, [startAt]);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
      setStartAt(null);
      setRefresh((n) => n + 1);
    }
    setBusy(false);
  }
  const book = () => run(async () => setBooked(await api<Appointment>('/appointments', { method: 'POST', body: { doctorId, startAt, reason: reason.trim() || undefined, ...who } })));
  const join = () => run(async () => {
    await api('/waitlist', { method: 'POST', body: { doctorId, date, ...who } });
    setWaiting(dayKey);
  });

  if (booked) {
    return (
      <Page key="booked" title={t("You're booked")}>
        <Card style={{ flexDirection: 'row', gap: 16, alignItems: 'center', borderRadius: 20 }}>
          <Slip no={booked.tokenNo} label={t('Your token')} />
          <View style={{ flex: 1, gap: 4 }}>
            <T kind="h2" style={{ fontSize: 21, lineHeight: 27 }}>{t('{day} at {time}', { day: longDay(booked.startAt), time: time12(booked.startAt) })}</T>
            <T>{list(booked.patient.bookedBy ? t('{name} with Dr {doctor}', { name: booked.patient.name, doctor: booked.doctor.name }) : t('Dr {doctor}', { doctor: booked.doctor.name }), booked.doctor.room)}</T>
          </View>
        </Card>
        <T>{t("Come 10 minutes early and tell the front desk your token number. We'll remind you the day before and an hour before.")}</T>
        <T>{t("Can't come? Please cancel in My visits, so someone else can have the time.")}</T>
        <Button title={t('Done')} onPress={onDone} />
        <Button title={t('Book another')} kind="secondary" onPress={() => { setBooked(null); setStartAt(null); setReason(''); setRefresh((n) => n + 1); }} />
      </Page>
    );
  }

  return (
    <Page key="book" title={t('Book a visit')} scrollRef={scroll}>
      <Step title={t('Who is the visit for?')}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip label={t('Me')} selected={!memberId} onPress={() => setMemberId(null)} />
          {(family.data ?? []).map((m) => <Chip key={m.id} label={m.name} selected={memberId === m.id} onPress={() => setMemberId(m.id)} />)}
          <Button title={t('Add someone')} kind="plain" icon={Plus} style={{ minHeight: 46, paddingHorizontal: 10 }} onPress={() => setAdding(true)} />
        </View>
      </Step>
      <Step title={t('Which doctor?')}>
        {doctors.error ? <><Notice kind="error">{doctors.error}</Notice><Button title={t('Try again')} kind="secondary" onPress={doctors.reload} /></> : !doctors.data ? <Loading /> : doctors.data.length === 0 ? <Card><Empty title={t('No doctors are taking bookings yet')}>{t('Please call the clinic.')}</Empty></Card> : doctors.data.map((d) => {
          const on = d.id === doctorId;
          return (
            <Pressable key={d.id} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { setDoctorId(d.id); setDate(null); setStartAt(null); setError(null); }} style={{ backgroundColor: on ? colors.primarySoft : colors.surface, borderWidth: on ? 2 : 1, borderColor: on ? colors.primary : colors.lineStrong, borderRadius: 14, padding: on ? 14 : 15 }}>
              <T kind="h3">{t('Dr {doctor}', { doctor: d.name })}</T>
              <T>{tx(d.specialty)}</T>
              <T kind="small" color={colors.muted}>{list(daysLine(d.workingDays), !!d.feePkr && t('fee {amount}', { amount: rs(d.feePkr) }))}</T>
            </Pressable>
          );
        })}
      </Step>
      {doctor && <Step title={t('Which day?')}><DayPicker key={doctor.id} doctorId={doctor.id} value={date} refreshKey={refresh} onChange={(d) => { setDate(d); setStartAt(null); }} /></Step>}
      {doctor && date && (
        <Step title={t('What time on {day}?', { day: longDay(date) })}>
          <SlotPicker doctorId={doctor.id} date={date} value={startAt} onChange={(s) => { setStartAt(s); setError(null); }} refreshKey={refresh} onLoaded={(s) => setCount({ key: dayKey, n: s.length })} />
          {full && (waiting === dayKey
            ? <Notice kind="success">{t("You're on the waitlist for {day}. If a time opens, we'll message you and hold it for 30 minutes.", { day: longDay(date) })}</Notice>
            : <Card style={{ gap: 12 }}><Rich text={t("**This day is full.** Join the waitlist and we'll offer you the first time that opens, or pick another day.")} /><Button title={t('Join the waitlist')} loading={busy} onPress={join} /></Card>)}
        </Step>
      )}
      {error && <Notice kind="error">{error}</Notice>}
      {doctor && startAt && (
        <Card style={{ gap: 16 }}>
          <View>
            <T kind="h2">{t('{day} at {time}', { day: longDay(startAt), time: time12(startAt) })}</T>
            <T>{t('{name} with Dr {doctor}', { name: member?.name ?? user?.name ?? '', doctor: doctor.name })}</T>
            {doctor.feePkr ? <T color={colors.muted}>{t('{amount}, paid at the clinic', { amount: rs(doctor.feePkr) })}</T> : null}
          </View>
          <Field label={t('Reason for the visit')} hint={t('Optional. Only the clinic sees this.')} placeholder={t('Fever for 3 days')} value={reason} onChangeText={setReason} maxLength={255} />
          <Button title={t('Confirm booking')} loading={busy} onPress={book} />
        </Card>
      )}
      {adding && <AddFamilySheet onClose={() => setAdding(false)} onAdded={(m) => { family.reload(); setMemberId(m.id); }} />}
    </Page>
  );
}
