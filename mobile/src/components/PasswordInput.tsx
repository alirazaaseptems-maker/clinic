import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { colors } from '../theme';

/** Password box with an eye button to show or hide what's typed. */
export function PasswordInput({ value, onChangeText, label = 'Password' }: { value: string; onChangeText: (v: string) => void; label?: string }) {
  const [visible, setVisible] = useState(false);
  return (
    <View style={styles.wrap}>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={!visible}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="password"
        textContentType="password"
        accessibilityLabel={label}
      />
      <Pressable
        onPress={() => setVisible((v) => !v)}
        accessibilityRole="button"
        accessibilityLabel={visible ? 'Hide password' : 'Show password'}
        hitSlop={8}
        style={styles.eyeBtn}
      >
        <Eye crossed={visible} />
      </Pressable>
    </View>
  );
}

/** A small eye drawn with views, so no icon package is needed. Crossed while the password is shown. */
function Eye({ crossed }: { crossed: boolean }) {
  return (
    <View style={styles.eye}>
      <View style={styles.eyeOutline}>
        <View style={styles.pupil} />
      </View>
      {crossed && <View style={styles.slash} />}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#B9C3BE', borderRadius: 8, backgroundColor: colors.surface },
  input: { flex: 1, minHeight: 48, paddingHorizontal: 12, fontSize: 16, color: colors.text },
  eyeBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  eye: { width: 26, height: 18, alignItems: 'center', justifyContent: 'center' },
  eyeOutline: {
    width: 24,
    height: 14,
    borderWidth: 2,
    borderColor: colors.muted,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pupil: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.muted },
  slash: { position: 'absolute', width: 28, height: 2, backgroundColor: colors.muted, transform: [{ rotate: '-35deg' }] },
});
