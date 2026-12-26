import { AtkinsonHyperlegibleNext_400Regular } from '@expo-google-fonts/atkinson-hyperlegible-next/400Regular';
import { AtkinsonHyperlegibleNext_600SemiBold } from '@expo-google-fonts/atkinson-hyperlegible-next/600SemiBold';
import { AtkinsonHyperlegibleNext_700Bold } from '@expo-google-fonts/atkinson-hyperlegible-next/700Bold';
import { AtkinsonHyperlegibleNext_800ExtraBold } from '@expo-google-fonts/atkinson-hyperlegible-next/800ExtraBold';
import { NotoNastaliqUrdu_400Regular } from '@expo-google-fonts/noto-nastaliq-urdu/400Regular';
import { NotoNastaliqUrdu_700Bold } from '@expo-google-fonts/noto-nastaliq-urdu/700Bold';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { CalendarPlus, ClipboardList, Home, MessageSquare, User as UserIcon, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import type { Notification } from './src/api';
import { AuthProvider, useAuth } from './src/auth';
import { direction, script } from './src/components/ui';
import { LangProvider, list, t } from './src/lang';
import type { Key } from './src/ur';
import { Brand } from './src/components/Brand';
import { AccountScreen } from './src/screens/AccountScreen';
import { BookScreen } from './src/screens/BookScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { MessagesScreen } from './src/screens/MessagesScreen';
import { VisitsScreen } from './src/screens/VisitsScreen';
import { colors, fonts } from './src/theme';
import { useLive } from './src/useLive';

type Tab = 'home' | 'book' | 'visits' | 'messages' | 'account';
const TABS: [Tab, Key, LucideIcon][] = [
  ['home', 'Home', Home],
  ['book', 'Book', CalendarPlus],
  ['visits', 'Visits', ClipboardList],
  ['messages', 'Messages', MessageSquare],
  ['account', 'Account', UserIcon],
];

const Waiting = () => <View style={styles.center}><ActivityIndicator color={colors.primary} size="large" /></View>;

function Main() {
  const { user, loading } = useAuth();
  if (loading) return <Waiting />;
  return <View style={[{ flex: 1 }, direction()]}>{user ? <SignedIn key={user.id} /> : <LoginScreen />}</View>;
}

function SignedIn() {
  const [tab, setTab] = useState<Tab>('home');
  // A new key starts the booking page fresh, optionally with the doctor and person filled in.
  const [booking, setBooking] = useState<{ key: number; doctorId?: number; memberId?: number | null }>({ key: 0 });
  const messages = useLive<Notification[]>('/notifications/mine', 20);
  const unread = tab === 'messages' ? 0 : (messages.data ?? []).filter((n) => !n.read).length;
  const book = (doctorId?: number, memberId?: number | null) => {
    setBooking((b) => ({ key: b.key + 1, doctorId, memberId }));
    setTab('book');
  };
  return (
    <View style={{ flex: 1 }}>
      <View style={styles.header}><Brand /></View>
      <View style={{ flex: 1 }}>
        {tab === 'home' && <HomeScreen onBook={book} onVisits={() => setTab('visits')} />}
        {tab === 'book' && <BookScreen key={booking.key} start={booking} onDone={() => setTab('home')} />}
        {tab === 'visits' && <VisitsScreen onBook={book} />}
        {tab === 'messages' && <MessagesScreen onRead={messages.reload} />}
        {tab === 'account' && <AccountScreen />}
      </View>
      <View style={styles.tabs} accessibilityRole="tablist">
        {TABS.map(([key, label, Icon]) => {
          const on = tab === key;
          return (
            <Pressable key={key} onPress={() => (key === 'book' ? book() : setTab(key))} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={key === 'messages' && unread ? list(t(label), t('{n} new', { n: unread })) : t(label)} style={styles.tab}>
              <Icon size={24} color={on ? colors.primary : colors.muted} />
              <Text style={script([styles.tabText, on && { color: colors.primary }])}>{t(label)}</Text>
              {key === 'messages' && unread > 0 && <View style={styles.dot}><Text style={styles.dotText}>{unread > 9 ? '9+' : unread}</Text></View>}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function App() {
  const [ready, failed] = useFonts({
    [fonts.regular]: AtkinsonHyperlegibleNext_400Regular,
    [fonts.medium]: AtkinsonHyperlegibleNext_600SemiBold,
    [fonts.bold]: AtkinsonHyperlegibleNext_700Bold,
    [fonts.heavy]: AtkinsonHyperlegibleNext_800ExtraBold,
    'Nastaliq-Regular': NotoNastaliqUrdu_400Regular,
    'Nastaliq-Bold': NotoNastaliqUrdu_700Bold,
  });
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <StatusBar style="dark" />
        {/* If the font can't load, carry on with the phone's own font. */}
        {ready || failed ? <LangProvider waiting={<Waiting />}><AuthProvider><Main /></AuthProvider></LangProvider> : <Waiting />}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { paddingHorizontal: 18, paddingVertical: 11, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.line },
  tabs: { flexDirection: 'row', backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.line },
  tab: { flex: 1, minHeight: 62, alignItems: 'center', justifyContent: 'center', gap: 3 },
  tabText: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.muted, textAlign: 'center' },
  dot: { position: 'absolute', top: 6, start: '56%', minWidth: 19, height: 19, borderRadius: 10, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  dotText: { fontFamily: fonts.bold, fontSize: 11.5, color: '#FFFFFF' },
});
