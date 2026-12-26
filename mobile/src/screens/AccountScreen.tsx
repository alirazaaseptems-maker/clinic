import { list, t, tx, useLang } from '../lang';
import { LogOut, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { api, type FamilyMember, type User } from '../api';
import { useAuth } from '../auth';
import { PasswordInput } from '../components/PasswordInput';
import { AddFamilySheet, personBody, PersonFields, personProblem, type Person } from '../components/PersonForm';
import { Button, Card, ConfirmSheet, Loading, Notice, Page, Segmented, Sheet, T } from '../components/ui';
import { colors } from '../theme';
import { useLive } from '../useLive';

type Msg = { kind: 'error' | 'success'; text: string } | null;

function EditSheet({ user, onClose, onSaved }: { user: User; onClose: () => void; onSaved: (u: User) => void }) {
  const [p, setP] = useState<Person>({ name: user.name, birthYear: user.birthYear ? String(user.birthYear) : '', gender: user.gender });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function save() {
    const problem = personProblem(p);
    if (problem) return setError(problem);
    setBusy(true);
    try {
      onSaved(await api<User>('/auth/me', { method: 'PATCH', body: personBody(p) }));
      onClose();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return <Sheet title={t('My details')} onClose={onClose} footer={<Button title={t('Save details')} loading={busy} onPress={save} />}><PersonFields value={p} onChange={setP} />{error && <Notice kind="error">{error}</Notice>}</Sheet>;
}

function PasswordSheet({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { signIn } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function save() {
    if (next.length < 6) return setError(t('Use a password of at least 6 characters.'));
    setBusy(true);
    try {
      await signIn('/auth/password', { current, next });
      onSaved();
      onClose();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <Sheet title={t('Change password')} onClose={onClose} footer={<Button title={t('Change password')} loading={busy} onPress={save} />}>
      <PasswordInput label={t('Current password')} value={current} onChangeText={setCurrent} />
      <PasswordInput isNew label={t('New password')} hint={t('At least 6 characters')} value={next} onChangeText={setNext} />
      {error && <Notice kind="error">{error}</Notice>}
    </Sheet>
  );
}

export function AccountScreen() {
  const { user, setUser, logout } = useAuth();
  const { lang, setLang } = useLang();
  const family = useLive<FamilyMember[]>('/family', 0);
  const [sheet, setSheet] = useState<'edit' | 'password' | 'family' | null>(null);
  const [removing, setRemoving] = useState<FamilyMember | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  if (!user) return null;
  async function remove(m: FamilyMember) {
    try {
      await api(`/family/${m.id}`, { method: 'DELETE' });
      setMsg({ kind: 'success', text: t('{name} removed', { name: m.name }) });
    } catch (e) {
      setMsg({ kind: 'error', text: (e as Error).message });
    }
    family.reload();
  }
  return (
    <Page title={t('My account')} onRefresh={family.reload}>
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      <Card style={{ gap: 14 }}>
        <View>
          <T kind="h2">{user.name}</T>
          <T color={colors.muted}>{user.phone}</T>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Button title={t('Edit details')} kind="secondary" style={{ minHeight: 46, flexGrow: 1 }} onPress={() => { setMsg(null); setSheet('edit'); }} />
          <Button title={t('Change password')} kind="secondary" style={{ minHeight: 46, flexGrow: 1 }} onPress={() => { setMsg(null); setSheet('password'); }} />
        </View>
      </Card>
      <Card style={{ gap: 12 }}>
        <T kind="h2">{t('Language')}</T>
        <Segmented value={lang} onChange={setLang} options={[['en', 'English'], ['ur', 'اردو']]} />
      </Card>
      <Card style={{ gap: 10 }}>
        <T kind="h2">{t('Family')}</T>
        <T color={colors.muted}>{t('Book for your children or parents with your own phone number.')}</T>
        {!family.data ? (family.error ? <Notice kind="error">{family.error}</Notice> : <Loading />) : family.data.map((m) => (
          <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10 }}>
            <View style={{ flex: 1 }}>
              <T kind="strong">{m.name}</T>
              <T color={colors.muted}>{list(tx(m.relation), m.age !== null && (m.age < 1 ? t('Under 1 year') : m.age === 1 ? t('1 year') : t('{n} years', { n: m.age })))}</T>
            </View>
            <Button title={t('Remove')} kind="plain" style={{ minHeight: 44, paddingHorizontal: 8 }} onPress={() => { setMsg(null); setRemoving(m); }} />
          </View>
        ))}
        <Button title={t('Add someone')} kind="secondary" icon={Plus} style={{ minHeight: 46 }} onPress={() => setSheet('family')} />
      </Card>
      <Button title={t('Sign out')} kind="secondary" icon={LogOut} onPress={logout} />
      {removing && <ConfirmSheet title={t('Remove {name}?', { name: removing.name })} body={t("You won't be able to book for them. Their past visits stay on record.")} yes={t('Remove')} no={t('Keep')} onYes={() => remove(removing)} onClose={() => setRemoving(null)} />}
      {sheet === 'edit' && <EditSheet user={user} onClose={() => setSheet(null)} onSaved={(u) => { setUser(u); setMsg({ kind: 'success', text: t('Details saved') }); }} />}
      {sheet === 'password' && <PasswordSheet onClose={() => setSheet(null)} onSaved={() => setMsg({ kind: 'success', text: t('Password changed. Other devices are signed out.') })} />}
      {sheet === 'family' && <AddFamilySheet onClose={() => setSheet(null)} onAdded={(m) => { family.reload(); setMsg({ kind: 'success', text: t('{name} added', { name: m.name }) }); }} />}
    </Page>
  );
}
