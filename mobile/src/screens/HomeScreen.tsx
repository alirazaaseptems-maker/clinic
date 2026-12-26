import { activeLang, list, t, tx } from '../lang';
import { CalendarPlus, ChevronRight } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { type DisplayDoctor, type MyVisits, type QueuePlace, type WaitlistEntry } from '../api';
import { useAuth } from '../auth';
import { Token } from '../components/Token';
import { OfferCard, TurnCard } from '../components/TurnCard';
import { Button, Card, Empty, Loading, Notice, Page, Rich, T } from '../components/ui';
import { addDays, longDay, relativeDay, time12, todayLocal } from '../format';
import { colors } from '../theme';
import { useLive } from '../useLive';
import { doctorState } from './LoginScreen';

export function HomeScreen({ onBook, onVisits }: { onBook: (doctorId?: number, memberId?: number | null) => void; onVisits: () => void }) {
  const { user } = useAuth();
  const visits = useLive<MyVisits>('/appointments/mine', 15);
  const queue = useLive<QueuePlace[]>('/queue/mine', 8);
  const waitlist = useLive<WaitlistEntry[]>('/waitlist/mine', 15);
  const clinic = useLive<{ doctors: DisplayDoctor[] }>('/queue/display', 15);
  const reload = () => Promise.all([visits.reload(), queue.reload(), waitlist.reload(), clinic.reload()]);

  const today = todayLocal();
  const later = (visits.data?.upcoming ?? []).filter((v) => v.startAt.slice(0, 10) > today);
  const offers = (waitlist.data ?? []).filter((w) => w.status === 'offered');
  // A follow-up the doctor asked for, close to its date and not booked yet.
  const due = (visits.data?.past ?? []).find(
    (v) => v.followUpDate && v.followUpDate >= addDays(today, -21) && v.followUpDate <= addDays(today, 14) &&
      !visits.data!.upcoming.some((u) => u.doctor.id === v.doctor.id && u.patient.familyMemberId === v.patient.familyMemberId),
  );

  return (
    <Page title={t('Assalam o alaikum, {name}', { name: user?.name.split(' ')[0] ?? '' })} onRefresh={reload}>
      {visits.error && <Notice kind="error">{visits.error}</Notice>}
      {(queue.data ?? []).map((p) => <TurnCard key={p.appointment.id} place={p} />)}
      {offers.map((o) => <OfferCard key={o.id} entry={o} onDone={reload} />)}
      <Button title={t('Book a visit')} icon={CalendarPlus} onPress={() => onBook()} />
      {due && (
        <Card style={{ gap: 12, backgroundColor: colors.primarySoft, borderColor: colors.primarySoft }}>
          <Rich text={due.patient.bookedBy ? t('Dr {doctor} asked to see {name} again around **{day}**.', { doctor: due.doctor.name, name: due.patient.name, day: longDay(due.followUpDate!) }) : t('Dr {doctor} asked to see you again around **{day}**.', { doctor: due.doctor.name, day: longDay(due.followUpDate!) })} />
          <Button title={t('Book the follow-up')} kind="secondary" onPress={() => onBook(due.doctor.id, due.patient.familyMemberId)} />
        </Card>
      )}
      <View style={{ gap: 10 }}>
        <T kind="h2">{t('Coming up')}</T>
        <Card style={{ paddingVertical: 4 }}>
          {!visits.data ? (visits.error ? <Empty title={t('Not loaded')}>{t('Pull down to try again.')}</Empty> : <Loading />) : later.length === 0 ? (
            <Empty title={queue.data?.length ? t('Nothing booked after today') : t('No visits booked')}>{t('Pick a doctor and a free time. It takes about a minute.')}</Empty>
          ) : later.slice(0, 4).map((v, i) => (
            <Pressable key={v.id} onPress={onVisits} accessibilityRole="button" style={[row, i > 0 && line]}>
              <Token no={v.tokenNo} />
              <View style={{ flex: 1 }}>
                <T kind="strong">{t('{day} at {time}', { day: relativeDay(v.startAt), time: time12(v.startAt) })}</T>
                <T color={colors.muted}>{v.patient.bookedBy ? t('{name} with Dr {doctor}', { name: v.patient.name, doctor: v.doctor.name }) : t('Dr {doctor}', { doctor: v.doctor.name })}</T>
              </View>
              <ChevronRight size={20} color={colors.muted} style={activeLang() === 'ur' ? { transform: [{ scaleX: -1 }] } : undefined} />
            </Pressable>
          ))}
        </Card>
      </View>
      {(clinic.data?.doctors.length ?? 0) > 0 && (
        <View style={{ gap: 10 }}>
          <T kind="h2">{t('At the clinic now')}</T>
          <Card style={{ paddingVertical: 4 }}>
            {clinic.data!.doctors.map((d, i) => (
              <Pressable key={d.doctorId} onPress={() => onBook(d.doctorId)} accessibilityRole="button" accessibilityLabel={list(t('Book Dr {doctor}', { doctor: d.name }), doctorState(d))} style={[row, i > 0 && line]}>
                <Token no={d.nowToken} lit={!!d.nowToken} />
                <View style={{ flex: 1 }}>
                  <T kind="strong">{t('Dr {doctor}', { doctor: d.name })}</T>
                  <T kind="small" color={colors.muted}>{list(tx(d.specialty), doctorState(d))}</T>
                </View>
                <T kind="strong" color={colors.primary}>{t('Book')}</T>
              </Pressable>
            ))}
          </Card>
        </View>
      )}
    </Page>
  );
}

const row = { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 } as const;
const line = { borderTopWidth: 1, borderTopColor: colors.line } as const;
