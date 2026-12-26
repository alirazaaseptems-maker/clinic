import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, type Notification } from '../api';
import { Card } from '../components/ui';
import { dayLabel, time12 } from '../format';
import { colors } from '../theme';

export function MessagesScreen() {
  const [list, setList] = useState<Notification[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async () => {
    const l = await api<Notification[]>('/notifications/mine').catch(() => [] as Notification[]);
    setList(l);
    if (l.some((n) => !n.read)) api('/notifications/mine/read', { method: 'POST' }).catch(() => {});
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <ScrollView
      contentContainerStyle={styles.wrap}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
    >
      <Text style={styles.h1}>Messages</Text>
      <Card>
        {!list ? (
          <Text style={styles.muted}>Loading…</Text>
        ) : list.length === 0 ? (
          <Text style={styles.muted}>No messages yet.</Text>
        ) : (
          list.map((n) => (
            <View key={n.id} style={styles.row}>
              <Text style={styles.mutedSmall}>{dayLabel(n.sentAtLocal)}, {time12(n.sentAtLocal)}</Text>
              <Text style={[styles.text, !n.read && { fontWeight: '700' }]}>{n.message}</Text>
            </View>
          ))
        )}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 16, gap: 16, paddingBottom: 40 },
  h1: { fontSize: 24, fontWeight: '700', color: colors.text },
  muted: { color: colors.muted },
  mutedSmall: { color: colors.muted, fontSize: 12 },
  text: { color: colors.text, lineHeight: 20 },
  row: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border, gap: 4 },
});
