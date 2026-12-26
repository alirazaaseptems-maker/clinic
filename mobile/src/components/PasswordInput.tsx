import { activeLang, t } from '../lang';
import { Eye, EyeOff } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { colors } from '../theme';
import { Field } from './ui';

/** Password box with an eye button to show or hide what's typed. */
export function PasswordInput({ value, onChangeText, label, hint, isNew }: { value: string; onChangeText: (v: string) => void; label: string; hint?: string; isNew?: boolean }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <View>
      <Field label={label} hint={hint} value={value} onChangeText={onChangeText} secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false} maxLength={72} autoComplete={isNew ? 'new-password' : 'current-password'} textContentType={isNew ? 'newPassword' : 'password'} style={{ paddingEnd: 56 }} />
      <Pressable onPress={() => setVisible((v) => !v)} accessibilityRole="button" accessibilityLabel={visible ? t('Hide password') : t('Show password')} style={{ position: 'absolute', end: 2, top: activeLang() === 'ur' ? 39 : 29, width: 52, height: 52, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={22} color={colors.muted} />
      </Pressable>
    </View>
  );
}
