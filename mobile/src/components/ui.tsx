import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { colors, radius } from '../theme';

export function Button({
  title,
  onPress,
  kind = 'primary',
  disabled,
  loading,
  style,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger' | 'ghost';
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
}) {
  const bg = kind === 'primary' ? colors.primary : kind === 'ghost' ? 'transparent' : colors.surface;
  const fg = kind === 'primary' ? colors.onPrimary : kind === 'danger' ? colors.danger : colors.text;
  const border = kind === 'primary' ? colors.primary : kind === 'ghost' ? 'transparent' : kind === 'danger' ? '#E6BDB8' : colors.border;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [styles.btn, { backgroundColor: bg, borderColor: border, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }, style]}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[styles.btnText, { color: fg }]}>{title}</Text>}
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Label({ children }: { children: ReactNode }) {
  return <Text style={styles.label}>{children}</Text>;
}

export function Notice({ kind, text, onClose }: { kind: 'error' | 'success' | 'info'; text: string; onClose?: () => void }) {
  const map = {
    error: [colors.dangerSoft, colors.danger],
    success: [colors.okSoft, colors.ok],
    info: [colors.infoSoft, colors.info],
  } as const;
  return (
    <View style={[styles.notice, { backgroundColor: map[kind][0] }]} accessibilityLiveRegion="polite">
      <Text style={{ color: map[kind][1], flex: 1 }}>{text}</Text>
      {onClose && (
        <Pressable onPress={onClose} accessibilityLabel="Close" hitSlop={12}>
          <Text style={{ color: map[kind][1], fontSize: 18 }}>×</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  btn: { minHeight: 48, borderRadius: 8, borderWidth: 1, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontWeight: '700', fontSize: 15 },
  card: { backgroundColor: colors.surface, borderRadius: radius, borderWidth: 1, borderColor: colors.border, padding: 16 },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 0.5, color: colors.muted, textTransform: 'uppercase', marginBottom: 8 },
  notice: { flexDirection: 'row', gap: 8, padding: 12, borderRadius: 8, alignItems: 'flex-start' },
});
