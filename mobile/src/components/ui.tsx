import { AlertCircle, CheckCircle2, Info, X, type LucideIcon } from 'lucide-react-native';
import { Children, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { activeLang, t } from '../lang';
import { colors, fonts, radius, urduFonts } from '../theme';

type Kind = 'body' | 'strong' | 'small' | 'h1' | 'h2' | 'h3';

/** All text goes through here, so the clinic font and sizes stay consistent. */
export function T({ kind = 'body', color, style, children, ...rest }: { kind?: Kind; color?: string; style?: StyleProp<TextStyle>; children: ReactNode; numberOfLines?: number; accessibilityLiveRegion?: 'polite' }) {
  const own = [text[kind], color ? { color } : null, style];
  return <Text {...rest} accessibilityRole={kind[0] === 'h' ? 'header' : undefined} style={script(own)}>{latinRuns(children, StyleSheet.flatten(own) ?? {})}</Text>;
}

/** In Urdu, keeps names and numbers in the clinic's Latin font instead of the serif one inside the Nastaliq file. */
function latinRuns(children: ReactNode, style: TextStyle): ReactNode {
  if (activeLang() !== 'ur') return children;
  return Children.map(children, (c) =>
    typeof c !== 'string' && typeof c !== 'number' ? c : String(c).split(/([A-Za-z0-9](?:[A-Za-z0-9 .:,'/-]*[A-Za-z0-9])?)/).map((part, i) => (i % 2 ? <Text key={i} style={{ fontFamily: style.fontFamily, fontSize: (style.fontSize ?? 16) * 0.95 }}>{part}</Text> : part)),
  );
}

/**
 * Switches a text style to Urdu when needed. Nastaliq hangs diagonally, so it
 * needs a slightly smaller size, much taller lines and no letter spacing.
 * Never set textAlign to 'right' here: phones flip left and right inside a
 * right-to-left layout, and unset text already starts on the reading side.
 */
export function script(style: StyleProp<TextStyle>): TextStyle {
  const s = StyleSheet.flatten(style) as TextStyle;
  if (activeLang() !== 'ur') return s;
  const size = Math.round((s.fontSize ?? 16) * 0.92 * 10) / 10;
  return { ...s, fontFamily: urduFonts[s.fontFamily ?? fonts.regular] ?? s.fontFamily, fontSize: size, lineHeight: Math.round(size * 2.25), letterSpacing: 0, writingDirection: 'rtl' };
}

/** Turns **this** into bold text. */
export function Rich({ text: value, color }: { text: string; color?: string }) {
  return <T color={color}>{value.split('**').map((part, i) => (i % 2 ? <T key={i} kind="strong">{part}</T> : part))}</T>;
}

/** Text someone typed, such as the doctor's advice: shown in its own language's direction, whatever the app's language. */
export function Typed({ children }: { children: string }) {
  const urdu = /[\u0600-\u06FF]/.test(children);
  const size = 16;
  return (
    <View style={{ direction: urdu ? 'rtl' : 'ltr' }}>
      <Text style={urdu ? { fontFamily: urduFonts[fonts.regular], fontSize: size, lineHeight: size * 2.25, color: colors.text, writingDirection: 'rtl' } : text.body}>{children}</Text>
    </View>
  );
}

/** Rows and sheets follow the reading direction. */
export const direction = (): ViewStyle => ({ direction: activeLang() === 'ur' ? 'rtl' : 'ltr' });

export function Button({ title, onPress, kind = 'primary', icon: Icon, disabled, loading, style }: { title: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'danger' | 'plain'; icon?: LucideIcon; disabled?: boolean; loading?: boolean; style?: ViewStyle }) {
  const bg = { primary: colors.primary, secondary: colors.surface, danger: colors.danger, plain: 'transparent' }[kind];
  const fg = { primary: '#FFFFFF', secondary: colors.text, danger: '#FFFFFF', plain: colors.primary }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [styles.btn, { backgroundColor: bg, borderColor: kind === 'secondary' ? colors.lineStrong : bg, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 }, style]}
    >
      {loading ? <ActivityIndicator color={fg} /> : (
        <>
          {Icon && <Icon size={20} color={fg} />}
          <T style={[styles.btnText, { color: fg, textAlign: 'center' }]}>{title}</T>
        </>
      )}
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Notice({ kind, children }: { kind: 'error' | 'success' | 'info'; children: ReactNode }) {
  const [bg, fg, Icon] = ({ error: [colors.dangerSoft, colors.danger, AlertCircle], success: [colors.okSoft, colors.ok, CheckCircle2], info: [colors.primarySoft, '#17306F', Info] } as const)[kind];
  return (
    <View style={[styles.notice, { backgroundColor: bg }]} accessibilityLiveRegion="polite">
      <Icon size={20} color={fg} />
      <T color={fg} style={{ flex: 1 }}>{children}</T>
    </View>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <T kind="h3" style={{ textAlign: 'center' }}>{title}</T>
      {typeof children === 'string' ? <T color={colors.muted} style={{ textAlign: 'center' }}>{children}</T> : children}
    </View>
  );
}

export const Loading = () => <ActivityIndicator color={colors.primary} style={{ marginVertical: 24 }} />;

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected }} style={[styles.chip, selected && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
      <T kind="strong" color={selected ? '#FFFFFF' : colors.text}>{label}</T>
    </Pressable>
  );
}

export function Segmented<V extends string>({ value, onChange, options }: { value: V; onChange: (v: V) => void; options: [V, string][] }) {
  return (
    <View style={styles.seg}>
      {options.map(([v, label]) => (
        <Pressable key={v} onPress={() => onChange(v)} accessibilityRole="button" accessibilityState={{ selected: v === value }} style={[styles.segBtn, v === value && styles.segOn]}>
          <T kind="strong" color={v === value ? colors.text : colors.muted}>{label}</T>
        </Pressable>
      ))}
    </View>
  );
}

export function Field({ label, hint, style, ...input }: { label: string; hint?: string } & TextInputProps) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <T kind="strong">{label}</T>
      <TextInput
        {...input}
        accessibilityLabel={label}
        placeholderTextColor="#67758C"
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        style={[styles.input, focus && { borderColor: colors.primary, borderWidth: 2, paddingHorizontal: 13 }, input.multiline && { minHeight: 84, paddingTop: 12, textAlignVertical: 'top' }, activeLang() === 'ur' && { textAlign: 'start', writingDirection: input.keyboardType ? 'ltr' : 'rtl' }, style]}
      />
      {hint && <T kind="small" color={colors.muted}>{hint}</T>}
    </View>
  );
}

/** A tab's page: heading, pull to refresh, room for the keyboard. */
export function Page({ title, children, onRefresh, scrollRef }: { title: string; children: ReactNode; onRefresh?: () => Promise<unknown>; scrollRef?: RefObject<ComponentRef<typeof ScrollView> | null> }) {
  const [refreshing, setRefreshing] = useState(false);
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={60}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.page}
        keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} tintColor={colors.primary} colors={[colors.primary]} onRefresh={async () => { setRefreshing(true); await onRefresh(); setRefreshing(false); }} /> : undefined}
      >
        <T kind="h1">{title}</T>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Slides up over the page for one short task. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.sheetWrap} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel={t('Close')} />
        <View style={[styles.sheet, direction()]}>
          <View style={styles.sheetHead}>
            <T kind="h2" style={{ flex: 1 }}>{title}</T>
            <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('Close')}><X size={26} color={colors.primary} /></Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 4, gap: 18, paddingBottom: 20 + insets.bottom }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export const text = StyleSheet.create({
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23, color: colors.text },
  strong: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 23, color: colors.text },
  small: { fontFamily: fonts.regular, fontSize: 14.5, lineHeight: 21, color: colors.text },
  h1: { fontFamily: fonts.bold, fontSize: 27, lineHeight: 33, letterSpacing: -0.4, color: colors.text },
  h2: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 25, color: colors.text },
  h3: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 23, color: colors.text },
});

const styles = StyleSheet.create({
  btn: { minHeight: 52, borderRadius: radius.control, borderWidth: 1, paddingHorizontal: 18, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontFamily: fonts.medium, fontSize: 17 },
  card: { backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, padding: 16 },
  notice: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: radius.control, alignItems: 'flex-start' },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 16 },
  chip: { minHeight: 46, paddingHorizontal: 18, borderRadius: 23, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.surface, justifyContent: 'center' },
  seg: { flexDirection: 'row', backgroundColor: colors.sunken, borderRadius: 13, padding: 4 },
  segBtn: { flex: 1, minHeight: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: colors.surface },
  input: { fontFamily: fonts.regular, minHeight: 52, borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.control, paddingHorizontal: 14, fontSize: 17, color: colors.text, backgroundColor: colors.surface },
  page: { padding: 18, paddingBottom: 40, gap: 20 },
  sheetWrap: { flex: 1, backgroundColor: 'rgba(15,28,66,0.5)' },
  sheet: { maxHeight: '90%', backgroundColor: colors.surface, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 20, paddingBottom: 14 },
});
