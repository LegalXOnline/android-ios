import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { inboxRouteFor } from '@providers/notificationRoute';
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
} from '@services/profile.service';
import {
  AppHeader,
  Chip,
  EmptyState,
  ErrorState,
  Icon,
  LoadingIndicator,
  PrimaryButton,
  SafeScreenWrapper,
  type IconName,
} from '@shared/components';
import { useGoBack } from '@shared/hooks/useGoBack';
import { LX, LXShape, LXType } from '@theme';

const ICONS: Record<string, IconName> = { consultation: 'phone', payment: 'wallet', document: 'document' };

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export function NotificationsScreen() {
  const goBack = useGoBack('/profile');
  const router = useRouter();
  const [rows, setRows] = useState<AppNotification[] | null>(null);
  const [error, setError] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    () =>
      getNotifications().then(
        (next) => {
          setRows(next);
          setError('');
        },
        (e: Error) => setError(e.message),
      ),
    [],
  );

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const open = (row: AppNotification) => {
    if (!row.is_read) {
      setRows((prev) => prev && prev.map((r) => (r.id === row.id ? { ...r, is_read: true } : r)));
      // Not worth an error over the screen being opened: it shows as unread next time.
      markNotificationRead(row.id).catch(() => undefined);
    }
    const route = inboxRouteFor(row);
    if (route) router.push(route as Href);
  };

  const readAll = async () => {
    try {
      await markAllNotificationsRead();
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const header = <AppHeader title="Notifications" showBack onBackPress={goBack} showProfile={false} />;

  if (!rows) {
    return (
      <SafeScreenWrapper edges={['top', 'left', 'right']}>
        {header}
        {error ? <ErrorState description={error} onRetry={() => void load()} /> : <LoadingIndicator />}
      </SafeScreenWrapper>
    );
  }

  const shown = unreadOnly ? rows.filter((r) => !r.is_read) : rows;

  return (
    <SafeScreenWrapper edges={['top', 'left', 'right']}>
      {header}
      <View style={styles.bar}>
        <Chip label="All" selected={!unreadOnly} onPress={() => setUnreadOnly(false)} />
        <Chip label="Unread" selected={unreadOnly} onPress={() => setUnreadOnly(true)} />
        <View style={styles.grow} />
        {rows.some((r) => !r.is_read) ? (
          <PrimaryButton label="Mark all read" variant="text" onPress={() => void readAll()} />
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <FlatList
        data={shown}
        keyExtractor={(r) => r.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
        ListEmptyComponent={
          <EmptyState
            title={unreadOnly ? 'Nothing unread' : 'No notifications yet'}
            description="Updates about your orders, consultations and payments appear here."
            icon="bell"
          />
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => open(item)}
            accessibilityRole="button"
            accessibilityLabel={`${item.is_read ? '' : 'Unread. '}${item.title}. ${item.message}. ${when(item.created_at)}`}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <Icon name={ICONS[item.type] ?? 'bell'} size={20} color={LX.inkMuted} />
            <View style={styles.grow}>
              <Text style={[styles.title, !item.is_read && styles.unread]}>{item.title}</Text>
              <Text style={styles.message}>{item.message}</Text>
              <Text style={styles.time}>{when(item.created_at)}</Text>
            </View>
            {item.is_read ? null : <Text style={styles.newTag}>New</Text>}
          </Pressable>
        )}
      />
    </SafeScreenWrapper>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20, minHeight: 56 },
  grow: { flex: 1 },
  list: { paddingHorizontal: 20, paddingBottom: 32, gap: 8 },
  row: { flexDirection: 'row', gap: 12, padding: 16, borderRadius: LXShape.md, backgroundColor: LX.surface },
  pressed: { opacity: 0.7 },
  title: { ...LXType.bodyMedium, color: LX.ink },
  unread: { ...LXType.titleSmall, color: LX.ink },
  message: { ...LXType.bodySmall, color: LX.inkMuted, marginTop: 2 },
  time: { ...LXType.bodySmall, fontSize: 12, color: LX.inkMuted, marginTop: 6 },
  newTag: { ...LXType.label, fontSize: 12, color: LX.goldText },
  error: { ...LXType.bodySmall, color: LX.danger, paddingHorizontal: 20, paddingBottom: 8 },
});
