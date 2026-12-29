import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { RateLawyerCard } from '@features/consultation/RateLawyerCard';
import { getMyConsultations, type ConsultationSummary } from '@services/consultations.service';
import { getLawyers } from '@services/lawyers.service';
import {
  AppHeader,
  Badge,
  Chip,
  EmptyState,
  ErrorState,
  Icon,
  LoadingIndicator,
  PrimaryButton,
  SafeScreenWrapper,
  SecondaryButton,
} from '@shared/components';
import { useGoBack } from '@shared/hooks/useGoBack';
import { LX, LXShape, LXType } from '@theme';

const MODE_ICON = { chat: 'chat', voice: 'phone', video: 'video' } as const;
const MODE_NAME = { chat: 'Chat', voice: 'Voice call', video: 'Video call' } as const;

type Kind = 'Open' | 'Completed' | 'Cancelled';
const TONE = { Open: 'warning', Completed: 'success', Cancelled: 'danger' } as const;

const kindOf = (status: string): Kind =>
  status === 'completed' ? 'Completed' : status === 'cancelled' ? 'Cancelled' : 'Open';

function duration(c: ConsultationSummary): string | null {
  if (!c.started_at || !c.ended_at) return null;
  const minutes = Math.ceil((new Date(c.ended_at).getTime() - new Date(c.started_at).getTime()) / 60_000);
  return `${Math.max(1, minutes)} min`;
}

export function CallHistoryScreen() {
  const router = useRouter();
  const goBack = useGoBack('/profile');
  const [rows, setRows] = useState<ConsultationSummary[] | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const [nextPage, setNextPage] = useState<number | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'All' | Kind>('All');
  const [ratingId, setRatingId] = useState<string | null>(null);

  const load = useCallback(() => {
    // The history rows carry only the lawyer's id; the directory has the name.
    getLawyers()
      .then((all) => setNames(Object.fromEntries(all.map((l) => [l.slug, l.name]))))
      .catch(() => undefined);
    return getMyConsultations().then(
      (page) => {
        setRows(page.consultations);
        setNextPage(page.hasMore ? 2 : null);
        setError('');
      },
      (e: Error) => setError(e.message),
    );
  }, []);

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

  const more = async () => {
    if (!nextPage) return;
    setLoadingMore(true);
    try {
      const page = await getMyConsultations(nextPage);
      setRows((prev) => {
        const seen = new Set(prev?.map((c) => c.id));
        return [...(prev ?? []), ...page.consultations.filter((c) => !seen.has(c.id))];
      });
      setNextPage(page.hasMore ? nextPage + 1 : null);
    } catch (e) {
      setError((e as Error).message);
    }
    setLoadingMore(false);
  };

  const header = <AppHeader title="My Consultations" showBack onBackPress={goBack} showProfile={false} />;

  if (!rows) {
    return (
      <SafeScreenWrapper edges={['top', 'left', 'right']}>
        {header}
        {error ? <ErrorState description={error} onRetry={() => void load()} /> : <LoadingIndicator />}
      </SafeScreenWrapper>
    );
  }

  const shown = filter === 'All' ? rows : rows.filter((c) => kindOf(c.status) === filter);

  return (
    <SafeScreenWrapper edges={['top', 'left', 'right']}>
      {header}
      <View style={styles.filters}>
        {(['All', 'Open', 'Completed', 'Cancelled'] as const).map((f) => (
          <Chip key={f} label={f} selected={filter === f} onPress={() => setFilter(f)} />
        ))}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <FlatList
        data={shown}
        extraData={[names, ratingId]}
        keyExtractor={(c) => c.id}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
        ListEmptyComponent={
          <EmptyState
            title="No consultations here"
            description="Your chats and calls with advocates are listed here."
            icon="chat"
            actionLabel="Find an advocate"
            onActionPress={() => router.push('/(tabs)/talk-to-lawyer' as Href)}
          />
        }
        ListFooterComponent={
          nextPage ? (
            <SecondaryButton label="Load more" onPress={() => void more()} loading={loadingMore} disabled={loadingMore} />
          ) : null
        }
        renderItem={({ item }) => {
          const kind = kindOf(item.status);
          const name = names[item.lawyer_id];
          const facts = [
            MODE_NAME[item.type],
            new Date(item.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
            duration(item),
            // The server's figure. Working it out here could disagree with the wallet.
            item.credits_charged_paise == null
              ? null
              : `₹${(item.credits_charged_paise / 100).toLocaleString('en-IN')} charged`,
          ].filter(Boolean);
          return (
            <View style={styles.card}>
              <View style={styles.top}>
                <Icon name={MODE_ICON[item.type]} size={22} color={LX.goldText} />
                <Text style={styles.name}>{name ?? 'Advocate'}</Text>
                <Badge label={kind} variant={TONE[kind]} />
              </View>
              <Text style={styles.muted}>{facts.join(' · ')}</Text>
              <View style={styles.actions}>
                {kind === 'Open' ? (
                  <PrimaryButton
                    label="Open"
                    onPress={() => router.push({ pathname: '/consultation/[id]', params: { id: item.id } })}
                  />
                ) : (
                  <SecondaryButton
                    label="Consult again"
                    onPress={() => router.push(`/lawyer/${item.lawyer_id}` as Href)}
                  />
                )}
                {kind === 'Completed' && item.started_at && ratingId !== item.id ? (
                  <PrimaryButton label="Rate" variant="text" onPress={() => setRatingId(item.id)} />
                ) : null}
              </View>
              {ratingId === item.id ? <RateLawyerCard lawyerId={item.lawyer_id} lawyerName={name} /> : null}
            </View>
          );
        }}
      />
    </SafeScreenWrapper>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 20, paddingVertical: 8 },
  list: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 40, gap: 12 },
  card: { backgroundColor: LX.surface, borderRadius: LXShape.md, padding: 16, gap: 10 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { ...LXType.titleSmall, color: LX.ink, flex: 1 },
  muted: { ...LXType.bodySmall, color: LX.inkMuted },
  actions: { flexDirection: 'row', gap: 8 },
  error: { ...LXType.bodySmall, color: LX.danger, paddingHorizontal: 20, paddingBottom: 8 },
});
