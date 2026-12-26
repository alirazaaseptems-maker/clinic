import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { API_URL, CLINIC_NAME } from '../api';
import { useAuth } from '../auth';
import { PasswordInput } from '../components/PasswordInput';
import { Button, Card, Notice } from '../components/ui';
import { colors } from '../theme';

export function LoginScreen() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      if (mode === 'login') await login(phone.trim(), password);
      else await register(name.trim(), phone.trim(), password);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
        <View style={styles.brand}>
          <View style={styles.mark}><Text style={styles.markText}>+</Text></View>
          <Text style={styles.brandText}>{CLINIC_NAME}</Text>
        </View>
        <Text style={styles.title}>{mode === 'login' ? 'Sign in' : 'Create your account'}</Text>
        <Text style={styles.sub}>
          {mode === 'login' ? 'Book, change or cancel your visits.' : 'Been to the clinic before? Use the same phone number and your visits will show up.'}
        </Text>
        <Card style={{ gap: 14 }}>
          {error && <Notice kind="error" text={error} />}
          {mode === 'register' && (
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Full name</Text>
              <TextInput style={styles.input} value={name} onChangeText={setName} autoComplete="name" accessibilityLabel="Full name" />
            </View>
          )}
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Phone number</Text>
            <TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="03001234567" autoComplete="tel" autoCorrect={false} accessibilityLabel="Phone number" />
          </View>
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Password</Text>
            <PasswordInput value={password} onChangeText={setPassword} />
          </View>
          <Button title={mode === 'login' ? 'Sign in' : 'Create account'} onPress={submit} loading={busy} />
          <Button
            kind="ghost"
            title={mode === 'login' ? 'New here? Create an account' : 'Already have an account? Sign in'}
            onPress={() => {
              setMode(mode === 'login' ? 'register' : 'login');
              setError(null);
            }}
          />
        </Card>
        {__DEV__ && <Text style={styles.server}>Server: {API_URL}</Text>}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 20, paddingTop: 48, gap: 12, flexGrow: 1 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
  mark: { width: 32, height: 32, borderRadius: 8, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  markText: { color: colors.onPrimary, fontSize: 22, fontWeight: '700', lineHeight: 26 },
  brandText: { fontSize: 18, fontWeight: '700', color: colors.text },
  title: { fontSize: 26, fontWeight: '700', color: colors.text },
  sub: { color: colors.muted, marginBottom: 8 },
  field: { gap: 6 },
  server: { color: colors.muted, fontSize: 12, textAlign: 'center', marginTop: 8 },
  fieldLabel: { fontWeight: '600', color: colors.text },
  input: { minHeight: 48, borderWidth: 1, borderColor: '#B9C3BE', borderRadius: 8, paddingHorizontal: 12, fontSize: 16, backgroundColor: colors.surface, color: colors.text },
});
