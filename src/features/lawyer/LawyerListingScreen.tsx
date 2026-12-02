import { useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ListRenderItem,
} from 'react-native';
import Animated from 'react-native-reanimated';

import {
  EmptyState,
  ErrorState,
  Icon,
  LawyerCard,
  SafeScreenWrapper,
  SkeletonList,
  type ConsultMode,
  type LawyerCardData,
  type TonalTone,
} from '@shared/components';
import { LX, LXShape, LXType } from '@theme';
import { entering, reorder } from '@/theme/motion';

import { getLawyers, toListRow, type LawyerListRow } from '@services/lawyers.service';
import { getSavedLawyers, saveLawyer, unsaveLawyer } from '@services/account.service';

type LawyerSort = 'rating' | 'experience' | 'price_low' | 'price_high';
type LawyerCategory = string;

/** Cycled over the list so two cards in view never share an avatar tint. */
const AVATAR_TONES: TonalTone[] = ['gold', 'green', 'blue', 'amber'];

const SORT_LABELS: Record<LawyerSort, string> = {
  rating: 'Online first',
  experience: 'Most experienced',
  price_low: 'Lowest fee',
  price_high: 'Highest fee',
};

/** Tapping the sort control walks this order rather than opening a sheet. */
const SORT_CYCLE: LawyerSort[] = ['rating', 'experience', 'price_low'];

export function LawyerListingScreen({ topic }: { topic?: string } = {}) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<LawyerCategory>('All');
  const [sortOption, setSortOption] = useState<LawyerSort>('rating');
  const [isOnlineOnly, setIsOnlineOnly] = useState(false);
  const [favouriteIds, setFavouriteIds] = useState<Set<string>>(new Set());
  const [lawyers, setLawyers] = useState<LawyerListRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  // What the account has already saved. Without this the heart started empty
  // on every open, so an advocate saved yesterday looked unsaved today.
  useEffect(() => {
    let cancelled = false;
    getSavedLawyers()
      .then((saved) => {
        if (!cancelled) setFavouriteIds(new Set(saved.map((l) => l.slug)));
      })
      // Signed out, or offline: the hearts stay empty rather than the screen
      // failing over a secondary detail.
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await getLawyers();
        if (!cancelled) {
          setLawyers(list.map(toListRow));
          setError(null);
        }
      } catch (err) {
        if (!cancelled) setError((err as Error).message);
      } finally {
        if (!cancelled) {
          setIsLoading(false);
          setRefreshing(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  // Derived, so a chip never promises a practice area nobody covers.
  const categories = useMemo<LawyerCategory[]>(() => {
    const seen = new Set<string>();
    for (const l of lawyers) for (const a of l.practice_areas) seen.add(a);
    return [...seen].sort();
  }, [lawyers]);

  const filteredLawyers = useMemo(() => {
    let list = lawyers.filter((lawyer) => {
      if (isOnlineOnly && !lawyer.is_available_now) return false;

      if (selectedCategory !== 'All') {
        const matchesCategory = lawyer.practice_areas.some(
          (area) => area.toLowerCase() === selectedCategory.toLowerCase(),
        );
        if (!matchesCategory) return false;
      }

      if (searchQuery.trim().length > 0) {
        const q = searchQuery.toLowerCase();
        const matchesName = lawyer.name.toLowerCase().includes(q);
        const matchesArea = lawyer.practice_areas.some((a) => a.toLowerCase().includes(q));
        const matchesTag = lawyer.expertise_tags.some((t) => t.toLowerCase().includes(q));
        const matchesLang = lawyer.languages.some((l) => l.toLowerCase().includes(q));
        const matchesLoc = lawyer.location.toLowerCase().includes(q);
        return matchesName || matchesArea || matchesTag || matchesLang || matchesLoc;
      }

      return true;
    });

    if (sortOption === 'rating') {
      // "Online first" is what the control says, so availability leads and
      // rating only breaks the tie.
      list = [...list].sort(
        (a, b) =>
          Number(b.is_available_now) - Number(a.is_available_now) || b.rating_avg - a.rating_avg,
      );
    } else if (sortOption === 'experience') {
      list = [...list].sort((a, b) => b.experience_years - a.experience_years);
    } else if (sortOption === 'price_low') {
      list = [...list].sort((a, b) => a.fee_chat - b.fee_chat);
    } else if (sortOption === 'price_high') {
      list = [...list].sort((a, b) => b.fee_video - a.fee_video);
    }

    return list;
  }, [lawyers, searchQuery, selectedCategory, sortOption, isOnlineOnly]);

  const openProfile = useCallback(
    (lawyerId: string, mode?: ConsultMode) => {
      router.push({
        pathname: '/lawyer/[id]',
        params: {
          id: lawyerId,
          ...(mode ? { mode } : {}),
          // Carried so the consultation opens knowing what it is about.
          ...(topic ? { topic } : {}),
        },
      } as Href);
    },
    [router, topic],
  );

  /**
   * Flipped locally first, then persisted.
   *
   * Waiting on a round trip to fill in a heart reads as the tap not
   * registering; if the write fails the heart goes back, which is the only
   * honest thing to show.
   */
  const handleToggleFavourite = useCallback(async (lawyerId: string) => {
    let nowSaved = false;
    setFavouriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(lawyerId)) next.delete(lawyerId);
      else {
        next.add(lawyerId);
        nowSaved = true;
      }
      return next;
    });

    try {
      if (nowSaved) await saveLawyer(lawyerId);
      else await unsaveLawyer(lawyerId);
    } catch {
      setFavouriteIds((prev) => {
        const next = new Set(prev);
        if (nowSaved) next.delete(lawyerId);
        else next.add(lawyerId);
        return next;
      });
    }
  }, []);

  const cycleSort = () =>
    setSortOption((current) => {
      const i = SORT_CYCLE.indexOf(current);
      return SORT_CYCLE[(i + 1) % SORT_CYCLE.length];
    });

  const renderHeader = () => (
    <View style={styles.header}>
      <Text style={styles.title}>Talk to a lawyer</Text>

      {topic ? (
        <View style={styles.topic}>
          <Icon name="document" size={18} color={LX.onGoldSofter} />
          <Text style={styles.topicText} numberOfLines={2}>
            About <Text style={styles.topicName}>{topic}</Text>
          </Text>
        </View>
      ) : null}

      <View style={styles.search}>
        <Icon name="search" size={24} color={LX.inkMuted} />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search by name or practice area"
          placeholderTextColor={LX.inkMuted}
          accessibilityLabel="Search advocates"
          style={styles.searchInput}
          returnKeyType="search"
        />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filters}
      >
        <FilterChip
          label="Online now"
          selected={isOnlineOnly}
          showCheck
          onPress={() => setIsOnlineOnly((on) => !on)}
        />
        {categories.map((category) => (
          <FilterChip
            key={category}
            label={category}
            selected={selectedCategory === category}
            onPress={() =>
              setSelectedCategory((current) => (current === category ? 'All' : category))
            }
          />
        ))}
      </ScrollView>

      <View style={styles.resultRow}>
        <Text style={styles.resultCount}>
          {filteredLawyers.length} verified {filteredLawyers.length === 1 ? 'advocate' : 'advocates'}
        </Text>
        <Pressable
          onPress={cycleSort}
          accessibilityRole="button"
          accessibilityLabel={`Sort: ${SORT_LABELS[sortOption]}. Tap to change.`}
          style={styles.sort}
        >
          <Text style={styles.sortText}>{SORT_LABELS[sortOption]}</Text>
          <Icon name="sort" size={20} color={LX.goldText} />
        </Pressable>
      </View>
    </View>
  );

  const renderItem: ListRenderItem<LawyerListRow> = useCallback(
    ({ item, index }) => (
      <Animated.View entering={entering(index)}>
        <LawyerCard
          lawyer={item as LawyerCardData}
          tone={AVATAR_TONES[index % AVATAR_TONES.length]}
          onPress={() => openProfile(item.id)}
          onModePress={(mode) => openProfile(item.id, mode)}
          onFavouritePress={() => void handleToggleFavourite(item.id)}
          isFavourited={favouriteIds.has(item.id)}
          testID={`lawyer-card-${item.id}`}
        />
      </Animated.View>
    ),
    [favouriteIds, openProfile, handleToggleFavourite],
  );

  return (
    <SafeScreenWrapper edges={['top', 'left', 'right']}>
      {isLoading ? (
        <View style={styles.skeletonPadding}>
          <SkeletonList count={3} />
        </View>
      ) : error ? (
        <ErrorState
          title="Could not load advocates"
          description={error}
          onRetry={() => {
            setIsLoading(true);
            setError(null);
            setAttempt((n) => n + 1);
          }}
        />
      ) : (
        <Animated.FlatList
          data={filteredLawyers}
          renderItem={renderItem}
          itemLayoutAnimation={reorder}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={renderHeader}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                setAttempt((n) => n + 1);
              }}
              tintColor={LX.goldText}
              colors={[LX.goldText]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title="No advocates found"
              description={`No advocate matches "${searchQuery || selectedCategory}". Try clearing your filters.`}
              icon="search"
              actionLabel="Reset filters"
              onActionPress={() => {
                setSearchQuery('');
                setSelectedCategory('All');
                setIsOnlineOnly(false);
                setSortOption('rating');
              }}
            />
          }
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeScreenWrapper>
  );
}

function FilterChip({
  label,
  selected,
  showCheck = false,
  onPress,
}: {
  label: string;
  selected: boolean;
  showCheck?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={[styles.chip, selected ? styles.chipOn : styles.chipOff]}
    >
      {showCheck && selected && <Icon name="check" size={18} color={LX.onGoldSoft} />}
      <Text style={[styles.chipText, selected && styles.chipTextOn]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  listContent: { paddingHorizontal: 20, paddingBottom: 24 },
  skeletonPadding: { paddingHorizontal: 20, paddingTop: 24 },

  header: { gap: 16, paddingTop: 24, paddingBottom: 16 },
  title: { ...LXType.display, color: LX.ink },
  topic: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: LXShape.md,
    backgroundColor: LX.goldSofter,
  },
  topicText: { flex: 1, ...LXType.bodyMedium, color: LX.onGoldSofter },
  topicName: { ...LXType.label, color: LX.onGoldSofter },

  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    height: 56,
    paddingHorizontal: 16,
    borderRadius: LXShape.xl,
    backgroundColor: LX.surfaceRaised,
  },
  searchInput: { flex: 1, minWidth: 0, ...LXType.body, color: LX.ink, padding: 0 },

  // Bleeds past the screen padding so the row reads as scrollable.
  filters: { gap: 8, paddingRight: 20 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: LXShape.chip,
    borderWidth: 1,
  },
  chipOn: { backgroundColor: LX.goldSoft, borderColor: LX.goldSoft },
  chipOff: { backgroundColor: 'transparent', borderColor: LX.borderStrong },
  chipText: { ...LXType.label, color: LX.inkMuted },
  chipTextOn: { color: LX.onGoldSoft },

  resultRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  resultCount: { ...LXType.bodyMedium, color: LX.inkMuted },
  sort: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    paddingLeft: 12,
    paddingRight: 4,
  },
  sortText: { ...LXType.label, color: LX.goldText },

  separator: { height: 12 },
});
