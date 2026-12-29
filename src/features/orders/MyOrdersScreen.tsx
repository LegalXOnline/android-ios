import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { getOrders, type AccountOrder } from '@services/account.service';
import { getDocumentOrders, type DocumentOrder } from '@services/documentOrders.service';
import {
  AppHeader,
  Badge,
  Chip,
  EmptyState,
  ErrorState,
  LoadingIndicator,
  SafeScreenWrapper,
  SpringPressable,
} from '@shared/components';
import { useGoBack } from '@shared/hooks/useGoBack';
import { LX, LXShape, LXType } from '@theme';

import { OrderProgress } from './OrderProgress';
import { rupees, shortDate, statusText, titleFromSlug } from './orderText';

type Tab = 'documents' | 'other';
type Item = { kind: 'doc'; data: DocumentOrder } | { kind: 'past'; data: AccountOrder };

export function MyOrdersScreen() {
  const router = useRouter();
  const goBack = useGoBack('/(tabs)');
  const [tab, setTab] = useState<Tab>('documents');
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (which: Tab) => {
    setError('');
    try {
      setItems(
        which === 'documents'
          ? (await getDocumentOrders()).map((data) => ({ kind: 'doc' as const, data }))
          : (await getOrders()).map((data) => ({ kind: 'past' as const, data })),
      );
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load(tab);
    }, [load, tab]),
  );

  const switchTab = (next: Tab) => {
    if (next === tab) return;
    setItems(null);
    setTab(next);
  };

  const refresh = async () => {
    setRefreshing(true);
    await load(tab);
    setRefreshing(false);
  };

  const render = ({ item }: { item: Item }) => {
    if (item.kind === 'past') {
      const o = item.data;
      return (
        <View style={styles.card}>
          <Text style={styles.name}>{o.serviceTitle}</Text>
          <Text style={styles.muted}>
            {shortDate(o.date)} · {o.status}
            {o.lawyerName ? ` · ${o.lawyerName}` : ''}
          </Text>
          <Text style={styles.price}>{rupees(Math.round(o.amount * 100))}</Text>
        </View>
      );
    }
    const o = item.data;
    const state = statusText(o.status, o.openOffer != null);
    return (
      <SpringPressable
        onPress={() => router.push({ pathname: '/orders/[id]', params: { id: o.id } } as unknown as Href)}
        accessibilityRole="button"
        accessibilityLabel={`${titleFromSlug(o.serviceSlug)}, ${state.label}`}
        scaleTo={0.99}
        style={styles.card}
      >
        <Badge label={state.label} variant={state.tone} />
        <Text style={styles.name}>{titleFromSlug(o.serviceSlug)}</Text>
        <Text style={styles.muted}>
          {o.orderNumber} · {shortDate(o.createdAt)}
        </Text>
        <OrderProgress status={o.status} />
        <Text style={styles.price}>{rupees(o.pricePaise)}</Text>
      </SpringPressable>
    );
  };

  return (
    <SafeScreenWrapper edges={['top', 'left', 'right']}>
      <AppHeader title="My Orders" showBack onBackPress={goBack} showProfile={false} />
      <View style={styles.tabs}>
        <Chip label="Documents" selected={tab === 'documents'} onPress={() => switchTab('documents')} />
        <Chip label="Other history" selected={tab === 'other'} onPress={() => switchTab('other')} />
      </View>
      {error && !items ? (
        <ErrorState description={error} onRetry={() => void load(tab)} />
      ) : !items ? (
        <LoadingIndicator />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i) => `${i.kind}-${i.data.id}`}
          renderItem={render}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
          ListHeaderComponent={error ? <Text style={styles.error}>{error}</Text> : null}
          ListEmptyComponent={
            <EmptyState
              icon="document"
              title="Nothing here yet"
              description="Your orders will appear here."
              actionLabel="Explore services"
              onActionPress={() => router.push('/(tabs)/documentation' as Href)}
            />
          }
        />
      )}
    </SafeScreenWrapper>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingVertical: 8 },
  list: { padding: 20, gap: 12 },
  card: { backgroundColor: LX.surface, borderRadius: LXShape.md, padding: 16, gap: 6 },
  name: { ...LXType.titleSmall, color: LX.ink },
  muted: { ...LXType.bodySmall, color: LX.inkMuted },
  price: { ...LXType.title, color: LX.ink },
  error: { ...LXType.bodySmall, color: LX.danger },
});
