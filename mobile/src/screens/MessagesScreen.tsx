import { activeLang, list, t } from '../lang';
import { useEffect } from 'react';
import { View } from 'react-native';
import { api, type Notification } from '../api';
import { Card, Empty, Loading, Notice, Page, T } from '../components/ui';
import { dayLabel, time12 } from '../format';
import { colors } from '../theme';
import { useLive } from '../useLive';

export function MessagesScreen({ onRead }: { onRead: () => void }) {
  const { data, error, reload } = useLive<Notification[]>('/notifications/mine', 0);
  useEffect(() => {
    if (data?.some((n) => !n.read)) api('/notifications/mine/read', { method: 'POST' }).then(onRead).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);
  return (
    <Page title={t('Messages')} onRefresh={reload}>
      {error && <Notice kind="error">{error}</Notice>}
      {!data ? (!error && <Loading />) : data.length === 0 ? <Card><Empty title={t('No messages yet')}>{t('Confirmations, reminders and queue updates show here.')}</Empty></Card> : (
        <Card style={{ paddingVertical: 2 }}>
          {data.map((n, i) => (
            <View key={n.id} style={{ paddingVertical: 14, gap: 4, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
              <T kind={n.read ? 'body' : 'strong'}>{activeLang() === 'ur' && n.messageUr ? n.messageUr : n.message}</T>
              <T kind="small" color={colors.muted}>{list(t('{day} at {time}', { day: dayLabel(n.sentAtLocal), time: time12(n.sentAtLocal) }), !n.read && t('New').toLowerCase())}</T>
            </View>
          ))}
        </Card>
      )}
    </Page>
  );
}
