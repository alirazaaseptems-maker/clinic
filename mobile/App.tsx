import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { CLINIC_NAME } from './src/api';
import { AuthProvider, useAuth } from './src/auth';
import { BookScreen } from './src/screens/BookScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { MessagesScreen } from './src/screens/MessagesScreen';
import { VisitsScreen } from './src/screens/VisitsScreen';
import { colors } from './src/theme';

type Tab = 'book' | 'visits' | 'messages';

function Main() {
  const { user, loading, logout } = useAuth();
  const [tab, setTab] = useState<Tab>('book');

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (!user) return <LoginScreen />;

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{CLINIC_NAME}</Text>
        <Pressable onPress={logout} accessibilityRole="button" hitSlop={10}>
          <Text style={styles.signOut}>Sign out</Text>
        </Pressable>
      </View>
      <View style={{ flex: 1 }}>
        {tab === 'book' && <BookScreen onBooked={() => setTab('visits')} />}
        {tab === 'visits' && <VisitsScreen />}
        {tab === 'messages' && <MessagesScreen />}
      </View>
      <View style={styles.tabs} accessibilityRole="tablist">
        {(
          [
            ['book', 'Book'],
            ['visits', 'My visits'],
            ['messages', 'Messages'],
          ] as const
        ).map(([key, label]) => (
          <Pressable
            key={key}
            onPress={() => setTab(key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === key }}
            style={[styles.tab, tab === key && styles.tabActive]}
          >
            <Text style={[styles.tabText, tab === key && styles.tabTextActive]}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <StatusBar style="dark" />
        <AuthProvider>
          <Main />
        </AuthProvider>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  headerTitle: { fontWeight: '700', fontSize: 16, color: colors.text },
  signOut: { color: colors.primary, fontWeight: '600' },
  tabs: { flexDirection: 'row', backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  tab: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  tabActive: { borderTopWidth: 3, borderTopColor: colors.primary },
  tabText: { color: colors.muted, fontWeight: '600' },
  tabTextActive: { color: colors.primary },
});
