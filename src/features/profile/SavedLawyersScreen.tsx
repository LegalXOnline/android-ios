import { useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import {
  AppHeader,
  EmptyState,
  ErrorState,
  LawyerCard,
  LoadingIndicator,
  SafeScreenWrapper,
  type LawyerCardData,
  type ConsultMode,
  type TonalTone,
} from '@shared/components';
import { Layout, Spacing } from '@theme';
import { useGoBack } from '@shared/hooks/useGoBack';
import { getSavedLawyers, unsaveLawyer, type SavedLawyer } from '@services/account.service';
import { apiAssetUrl } from '@services/api';

/** The API's directory shape, in the one the card already renders. */
/** Cycled so two cards in view never share an avatar tint. */
const AVATAR_TONES: TonalTone[] = ['gold', 'green', 'blue', 'amber'];

function toCard(l: SavedLawyer): LawyerCardData {
  return {
    id: l.slug,
    name: l.name,
    photo_url: apiAssetUrl(l.avatarUrl),
    experience_years: l.experience,
    rating_avg: l.rating,
    review_count: l.reviewCount,
    languages: l.languages,
    practice_areas: [l.primarySpec],
    fee_chat: l.fees.chat,
    fee_voice: l.fees.voice,
    fee_video: l.fees.video,
    is_available_now: false,
  };
}

export function SavedLawyersScreen() {
  const router = useRouter();
  const goBack = useGoBack();

  const [lawyers, setLawyers] = useState<LawyerCardData[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Bumping this re-runs the effect, so loading and refreshing are one code
  // path. setState called from a callback the effect invokes is flagged as a
  // cascading render, so the work is inline.
  const [reloadToken, setReloadToken] = useState(0);
  const reload = useCallback(() => setReloadToken((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const rows = (await getSavedLawyers()).map(toCard);
        if (cancelled) return;
        setLawyers(rows);
        setError(null);
      } catch (e) {
        if (!cancelled) setError((e as Error)?.message ?? 'Could not load your saved advocates.');
      } finally {
        if (!cancelled) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const openProfile = useCallback(
    (lawyerId: string, mode?: ConsultMode) => {
      router.push({
        pathname: '/lawyer/[id]',
        params: mode ? { id: lawyerId, mode } : { id: lawyerId },
      } as Href);
    },
    [router]
  );

  // Removed from the list first, then on the server. Waiting on a round trip
  // to un-tick a heart reads as the tap not registering.
  const handleRemoveFavourite = useCallback(
    async (lawyerId: string) => {
      const previous = lawyers;
      setLawyers((prev) => prev.filter((l) => l.id !== lawyerId));
      try {
        await unsaveLawyer(lawyerId);
      } catch {
        setLawyers(previous);
      }
    },
    [lawyers]
  );

  const renderItem = ({ item, index }: { item: LawyerCardData; index: number }) => (
    <LawyerCard
      lawyer={item}
      tone={AVATAR_TONES[index % AVATAR_TONES.length]}
      onPress={() => openProfile(item.id)}
      onModePress={(mode) => openProfile(item.id, mode)}
      onFavouritePress={() => void handleRemoveFavourite(item.id)}
      isFavourited
    />
  );

  if (loading) {
    return (
      <SafeScreenWrapper edges={['top', 'left', 'right']}>
        <AppHeader title="Saved Lawyers" showBack onBackPress={goBack} />
        <LoadingIndicator />
      </SafeScreenWrapper>
    );
  }

  if (error) {
    return (
      <SafeScreenWrapper edges={['top', 'left', 'right']}>
        <AppHeader title="Saved Lawyers" showBack onBackPress={goBack} />
        <ErrorState description={error} onRetry={() => { setLoading(true); reload(); }} />
      </SafeScreenWrapper>
    );
  }

  return (
    <SafeScreenWrapper edges={['top', 'left', 'right']}>
      <AppHeader title="Saved Lawyers" showBack onBackPress={goBack} />

      <FlatList
        data={lawyers}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); reload(); }}
          />
        }
        ListEmptyComponent={
          <EmptyState
            title="No Saved Lawyers"
            description="You haven't favorited any advocates yet. Tap the heart icon on any advocate profile to save them here."
            symbol={{ ios: 'heart.slash.fill', android: 'favorite_border', web: 'favorite_border' }}
            actionLabel="Browse Advocates"
            onActionPress={() => router.push('/(tabs)/talk-to-lawyer' as Href)}
          />
        }
        showsVerticalScrollIndicator={false}
      />
    </SafeScreenWrapper>
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingHorizontal: Layout.screenPaddingHWide,
    paddingVertical: Spacing.md,
    paddingBottom: Spacing.xxl + 20,
  },
  separator: {
    height: Spacing.md,
  },
});
