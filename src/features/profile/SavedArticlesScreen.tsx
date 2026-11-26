import { useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import {
  AppHeader,
  EmptyState,
  ErrorState,
  LoadingIndicator,
  SafeScreenWrapper,
} from '@shared/components';
import { Layout, Spacing } from '@theme';
import { useGoBack } from '@shared/hooks/useGoBack';
import { getSavedArticles, unsaveArticle, type SavedArticle } from '@services/account.service';

import { ArticleCard } from '../knowledge/components/ArticleCard';
import { type ArticlePayload } from '../knowledge/knowledge.placeholder';

/**
 * The card wants a full article; a bookmark list only has what it takes to
 * show one and open it. The rest is filled with what is true rather than
 * invented — no author, no reading time, because neither is known here.
 */
function toCard(a: SavedArticle): ArticlePayload {
  return {
    id: a.slug,
    title: a.title,
    category: a.category ?? 'Legal',
    author: '',
    readingTime: '',
    publishedDate: a.publishedAt
      ? new Date(a.publishedAt).toLocaleDateString('en-IN', {
          day: 'numeric', month: 'short', year: 'numeric',
        })
      : '',
    heroImageUrl: null,
    teaser: a.teaser,
    body: '',
    sources: [],
    isBookmarked: true,
  };
}

export function SavedArticlesScreen() {
  const router = useRouter();
  const goBack = useGoBack();

  const [articles, setArticles] = useState<SavedArticle[]>([]);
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
        const rows = await getSavedArticles();
        if (cancelled) return;
        setArticles(rows);
        setError(null);
      } catch (e) {
        if (!cancelled) setError((e as Error)?.message ?? 'Could not load your saved reading.');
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

  // The two kinds live on different routes: a rights explainer under
  // /knowledge, a legal short under /updates.
  const handleArticlePress = useCallback(
    (a: SavedArticle) => {
      router.push((a.kind === 'knowledge' ? `/knowledge/${a.slug}` : `/updates/${a.slug}`) as Href);
    },
    [router]
  );

  const handleRemoveBookmark = useCallback(
    async (a: SavedArticle) => {
      const previous = articles;
      setArticles((prev) => prev.filter((x) => !(x.kind === a.kind && x.slug === a.slug)));
      try {
        await unsaveArticle(a.kind, a.slug);
      } catch {
        setArticles(previous);
      }
    },
    [articles]
  );

  const renderItem = ({ item }: { item: SavedArticle }) => (
    <ArticleCard
      article={toCard(item)}
      onPress={() => handleArticlePress(item)}
      onBookmarkToggle={() => void handleRemoveBookmark(item)}
    />
  );

  if (loading) {
    return (
      <SafeScreenWrapper edges={['top', 'left', 'right']}>
        <AppHeader title="Saved Articles" showBack onBackPress={goBack} />
        <LoadingIndicator />
      </SafeScreenWrapper>
    );
  }

  if (error) {
    return (
      <SafeScreenWrapper edges={['top', 'left', 'right']}>
        <AppHeader title="Saved Articles" showBack onBackPress={goBack} />
        <ErrorState description={error} onRetry={() => { setLoading(true); reload(); }} />
      </SafeScreenWrapper>
    );
  }

  return (
    <SafeScreenWrapper edges={['top', 'left', 'right']}>
      <AppHeader title="Saved Articles" showBack onBackPress={goBack} />

      <FlatList
        data={articles}
        renderItem={renderItem}
        keyExtractor={(item) => `${item.kind}-${item.slug}`}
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
            title="No Saved Articles"
            description="You haven't bookmarked any legal guides or articles yet."
            symbol={{ ios: 'bookmark.slash.fill', android: 'bookmark_border', web: 'bookmark_border' }}
            actionLabel="Explore Knowledge Centre"
            onActionPress={() => router.push('/(tabs)/knowledge-centre' as Href)}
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
