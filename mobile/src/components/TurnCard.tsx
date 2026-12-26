import { list, t } from '../lang';
import { useState } from 'react';
import { View } from 'react-native';
import { api, type QueuePlace, type WaitlistEntry } from '../api';
import { longDay, minutesLeft, time12 } from '../format';
import { colors } from '../theme';
import { Slip } from './Token';
import { Button, Card, Notice, Rich, T } from './ui';

/** Today's visit: the token, and what to do or expect next. */
export function TurnCard({ place }: { place: QueuePlace }) {
  const a = place.appointment;
  const now = a.status === 'with_doctor';
  const room = a.doctor.room ?? t("the doctor's room");
  const head = now
    ? a.patient.bookedBy ? t("It's {name}'s turn. Go to {room}.", { name: a.patient.name, room }) : t("It's your turn. Go to {room}.", { room })
    : a.status === 'checked_in'
      ? place.ahead === 0 ? t("You're next") : place.ahead === 1 ? t('1 person ahead of you') : t('{n} people ahead of you', { n: place.ahead })
      : t('Today at {time}', { time: time12(a.startAt) });
  const nowSeeing = place.nowToken ? ` ${t('Token {n} is with the doctor now.', { n: place.nowToken })}` : '';
  return (
    <Card style={[{ gap: 14, borderRadius: 20 }, now && { backgroundColor: colors.lampSoft, borderColor: colors.lamp }]}>
      <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
        <Slip no={a.tokenNo} lit={now} />
        <View style={{ flex: 1, gap: 4 }}>
          <T kind="h2" style={{ fontSize: 22, lineHeight: 28 }} accessibilityLiveRegion="polite">{head}</T>
          <T>{list(a.patient.bookedBy && a.patient.name, t('Dr {doctor}', { doctor: a.doctor.name }), !now && a.doctor.room)}</T>
        </View>
      </View>
      {a.status === 'checked_in' && place.expectedAt && <Rich color={colors.muted} text={t('Expected around **{time}**.', { time: time12(place.expectedAt) }) + nowSeeing} />}
      {a.status === 'booked' && place.delayMinutes > 0 && <T kind="strong" color={colors.danger}>{t('The doctor is running about {n} minutes late.', { n: place.delayMinutes })}</T>}
      {a.status === 'booked' && <T color={colors.muted}>{t('Come 10 minutes early and tell the front desk your token number.')}{nowSeeing}</T>}
    </Card>
  );
}

/** A time held for someone on the waitlist. */
export function OfferCard({ entry, onDone }: { entry: WaitlistEntry; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const at = entry.offeredStartAt!;
  async function answer(kind: 'accept' | 'decline') {
    setBusy(true);
    setError(null);
    try {
      await api(`/waitlist/${entry.id}/${kind}`, { method: 'POST' });
      onDone();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }
  return (
    <Card style={{ gap: 12, borderColor: colors.primary, borderWidth: 2 }}>
      <T kind="h2">{t('A time opened up with Dr {doctor}', { doctor: entry.doctor.name })}</T>
      <Rich text={t("{name}, **{day} at {time}**. It's yours for the next {n} minutes.", { name: entry.patient.name, day: longDay(at), time: time12(at), n: minutesLeft(entry.offerExpiresAt!) })} />
      {error && <Notice kind="error">{error}</Notice>}
      <Button title={t('Take this time')} loading={busy} onPress={() => answer('accept')} />
      <Button title={t('No thanks')} kind="secondary" disabled={busy} onPress={() => answer('decline')} />
    </Card>
  );
}
