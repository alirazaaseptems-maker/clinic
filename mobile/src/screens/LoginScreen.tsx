import { activeLang, list, t } from '../lang';
import type { Key } from '../ur';
import { LangSwitch } from '../components/LangSwitch';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { api, API_URL, ApiError, type DisplayDoctor } from '../api';
import { useAuth } from '../auth';
import { Brand } from '../components/Brand';
import { PasswordInput } from '../components/PasswordInput';
import { Token } from '../components/Token';
import { Button, Field, Notice, T } from '../components/ui';
import { time12 } from '../format';
import { colors } from '../theme';
import { useLive } from '../useLive';

type Mode = 'login' | 'register' | 'claim' | 'forgot' | 'reset';

const COPY: Record<Mode, [Key, Key, Key]> = {
  login: ['Sign in', 'Use the phone number you gave the clinic.', 'Sign in'],
  register: ['Create your account', 'Been here before? Use the same phone number and your visits will be waiting for you.', 'Create account'],
  claim: ['Check your messages', "You've been to this clinic before. To keep your visits private, enter the 6-digit code we sent you.", 'Confirm and sign in'],
  forgot: ['Reset your password', "We'll send a 6-digit code to your phone.", 'Send the code'],
  reset: ['Choose a new password', 'Enter the code from our message or from the front desk. It works for 15 minutes.', 'Save and sign in'],
};

export function doctorState(d: DisplayDoctor): string {
  const late = d.delayMinutes > 0 && t('running about {n} min late', { n: d.delayMinutes });
  const waiting = d.waiting > 0 && t('{n} waiting', { n: d.waiting });
  if (d.nowToken) return list(t('Seeing token {n}', { n: d.nowToken }), waiting, late);
  if (d.state === 'open') return list(waiting || t('In now, nobody waiting'), late);
  if (d.state === 'later') return list(t('In from {time}', { time: time12(d.opensAt!) }), late);
  return d.state === 'done' ? t('Finished for today') : t('Not in today');
}

const Link = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <Pressable onPress={onPress} accessibilityRole="link" hitSlop={8} style={{ paddingVertical: 6 }}><T kind="strong" color={colors.primary}>{label}</T></Pressable>
);

export function LoginScreen() {
  const { signIn } = useAuth();
  const clinic = useLive<{ doctors: DisplayDoctor[] }>('/queue/display', 15);
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [title, lead, action] = COPY[mode];
  const go = (m: Mode) => { setMode(m); setError(null); setCode(''); setPassword(''); };

  async function submit() {
    if (phone.replace(/\D/g, '').length < 10) return setError(t('Enter your phone number, for example 0300 1234567.'));
    if ((mode === 'claim' || mode === 'reset') && code.length !== 6) return setError(t('The code has 6 digits.'));
    if (mode === 'register' && name.trim().length < 2) return setError(t('Please add your name.'));
    if ((mode === 'register' || mode === 'reset') && password.length < 6) return setError(t('Use a password of at least 6 characters.'));
    if (mode === 'login' && !password) return setError(t('Enter your password.'));
    setBusy(true);
    setError(null);
    try {
      if (mode === 'login') await signIn('/auth/login', { phone, password });
      else if (mode === 'forgot') {
        await api('/auth/forgot', { method: 'POST', body: { phone } });
        go('reset');
      } else if (mode === 'reset') await signIn('/auth/reset', { phone, code, password });
      else await signIn('/auth/register', { name: name.trim(), phone, password, lang: activeLang(), ...(mode === 'claim' ? { code } : {}) });
    } catch (e) {
      if (e instanceof ApiError && e.needsCode) setMode('claim');
      else setError((e as Error).message);
    }
    setBusy(false);
  }

  const doctors = clinic.data?.doctors ?? [];
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <View style={{ padding: 22, paddingTop: 28, gap: 22, flexGrow: 1 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Brand /><LangSwitch /></View>
          <View style={{ gap: 6, marginTop: 10 }}>
            <T kind="h1">{t(title)}</T>
            <T color={colors.muted}>{t(lead)}</T>
          </View>
          {error && <Notice kind="error">{error}</Notice>}
          <View style={{ gap: 18 }}>
            {mode === 'register' && <Field label={t('Your name')} value={name} onChangeText={setName} autoComplete="name" autoCapitalize="words" maxLength={120} />}
            {mode !== 'claim' && <Field label={t('Phone number')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="0300 1234567" autoComplete="tel" autoCorrect={false} />}
            {(mode === 'claim' || mode === 'reset') && <Field label={t('6-digit code')} hint={mode === 'claim' ? t('No message? The front desk can give you a code.') : undefined} value={code} onChangeText={(v) => setCode(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" textContentType="oneTimeCode" />}
            {(mode === 'login' || mode === 'register' || mode === 'reset') && (
              <PasswordInput key={mode} isNew={mode !== 'login'} label={mode === 'login' ? t('Password') : mode === 'register' ? t('Choose a password') : t('New password')} hint={mode === 'login' ? undefined : t('At least 6 characters')} value={password} onChangeText={setPassword} />
            )}
            <Button title={t(action)} onPress={submit} loading={busy} />
          </View>
          <View style={{ alignItems: 'flex-start', gap: 4 }}>
            {mode === 'login' && <Link label={t('Forgot your password?')} onPress={() => go('forgot')} />}
            {mode === 'login' && <Link label={t('New here? Create an account')} onPress={() => go('register')} />}
            {mode === 'forgot' && <Link label={t('I already have a code from the front desk')} onPress={() => go('reset')} />}
            {mode === 'reset' && <Link label={t('Send a new code')} onPress={() => go('forgot')} />}
            {mode === 'claim' && <Link label={t('Use a different number')} onPress={() => go('register')} />}
            {mode !== 'login' && <Link label={t('Back to sign in')} onPress={() => go('login')} />}
          </View>
          {__DEV__ && <T kind="small" color={colors.muted}>Test build. Server: {API_URL}</T>}
        </View>
        {doctors.length > 0 && (
          <View style={{ backgroundColor: colors.ink, padding: 22, paddingBottom: 36, gap: 4 }}>
            <T kind="h2" color="#FFFFFF">{t('At the clinic now')}</T>
            {doctors.map((d, i) => (
              <View key={d.doctorId} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: '#34498A' }}>
                {d.nowToken ? <Token no={d.nowToken} lit /> : <View style={{ width: 46, height: 46, borderRadius: 10, backgroundColor: colors.inkSoft }} />}
                <View style={{ flex: 1 }}>
                  <T kind="strong" color="#FFFFFF">{t('Dr {doctor}', { doctor: d.name })}</T>
                  <T kind="small" color={colors.onInk}>{doctorState(d)}</T>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
