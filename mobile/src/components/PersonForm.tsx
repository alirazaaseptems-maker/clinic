import { t, tx } from '../lang';
import { useState } from 'react';
import { View } from 'react-native';
import { api, type FamilyMember, type Gender } from '../api';
import { todayLocal } from '../format';
import { Button, Chip, Field, Notice, Sheet, T } from './ui';

export interface Person {
  name: string;
  birthYear: string;
  gender: Gender | null;
}

export const personBody = (p: Person) => ({ name: p.name.trim(), birthYear: p.birthYear ? Number(p.birthYear) : null, gender: p.gender });

export function personProblem(p: Person): string | null {
  if (p.name.trim().length < 2) return t('Please add the name.');
  const y = Number(p.birthYear);
  if (p.birthYear && !(y >= 1900 && y <= Number(todayLocal().slice(0, 4)))) return t('Check the year of birth, for example 1990.');
  return null;
}

export function PersonFields({ value, onChange }: { value: Person; onChange: (p: Person) => void }) {
  return (
    <>
      <Field label={t('Name')} value={value.name} onChangeText={(name) => onChange({ ...value, name })} maxLength={120} autoCapitalize="words" />
      <Field label={t('Year of birth')} hint={t('Optional. It helps the doctor.')} value={value.birthYear} onChangeText={(v) => onChange({ ...value, birthYear: v.replace(/\D/g, '') })} keyboardType="number-pad" maxLength={4} placeholder="1990" />
      <View style={{ gap: 8 }}>
        <T kind="strong">{t('Gender')}</T>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {(['female', 'male', 'other'] as const).map((g) => <Chip key={g} label={{ female: t('Female'), male: t('Male'), other: t('Other') }[g]} selected={value.gender === g} onPress={() => onChange({ ...value, gender: value.gender === g ? null : g })} />)}
        </View>
      </View>
    </>
  );
}

export function AddFamilySheet({ onClose, onAdded }: { onClose: () => void; onAdded: (m: FamilyMember) => void }) {
  const [person, setPerson] = useState<Person>({ name: '', birthYear: '', gender: null });
  const [relation, setRelation] = useState('Child');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function save() {
    const problem = personProblem(person);
    if (problem) return setError(problem);
    setBusy(true);
    setError(null);
    try {
      onAdded(await api<FamilyMember>('/family', { method: 'POST', body: { ...personBody(person), relation } }));
      onClose();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <Sheet title={t('Add a family member')} onClose={onClose}>
      <PersonFields value={person} onChange={setPerson} />
      <View style={{ gap: 8 }}>
        <T kind="strong">{t('Relation')}</T>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {['Child', 'Wife', 'Husband', 'Mother', 'Father', 'Other'].map((r) => <Chip key={r} label={tx(r)} selected={relation === r} onPress={() => setRelation(r)} />)}
        </View>
      </View>
      {error && <Notice kind="error">{error}</Notice>}
      <Button title={t('Add')} onPress={save} loading={busy} />
    </Sheet>
  );
}
