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
  SafeScreenWrapper,
  ServiceCard,
  SkeletonList,
  type TonalTone,
} from '@shared/components';
import { LX, LXShape, LXType } from '@theme';
import { entering } from '@/theme/motion';
import { tagText } from '@features/orders/orderText';

import { getServices, type ServiceCard as ServiceCardData } from '@services/services.service';

import { HowItWorks } from './components/HowItWorks';

type DocSort = 'default' | 'price_low' | 'price_high' | 'alphabetical';

/** Cycled over the list so two cards in view never share an icon tint. */
const CARD_TONES: TonalTone[] = ['gold', 'green', 'blue', 'amber'];

const SORT_LABELS: Record<DocSort, string> = {
  default: 'Most popular',
  alphabetical: 'A to Z',
  price_low: 'Lowest price',
  price_high: 'Highest price',
};

/** Tapping the sort control walks this order rather than opening a sheet. */
const SORT_CYCLE: DocSort[] = ['default', 'price_low', 'alphabetical'];

export function DocumentationListScreen() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [sortOption, setSortOption] = useState<DocSort>('default');
  const [services, setServices] = useState<ServiceCardData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await getServices();
        if (!cancelled) {
          setServices(list);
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

  const retry = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setAttempt((n) => n + 1);
  }, []);

  // Derived from the catalogue, so a chip never promises a category that is
  // empty. The list used to be hard-coded in five upper-case strings, which
  // drifted the moment a service was added with a tag not among them.
  const categories = useMemo(() => {
    const seen = new Set<string>();
    for (const s of services) if (s.tag) seen.add(s.tag);
    return [...seen].sort();
  }, [services]);

  const filteredServices = useMemo(() => {
    let list = services.filter((service) => {
      if (selectedCategory !== 'All' && service.tag !== selectedCategory) return false;

      if (searchQuery.trim().length > 0) {
        const q = searchQuery.toLowerCase();
        return (
          service.title.toLowerCase().includes(q) ||
          service.description.toLowerCase().includes(q) ||
          service.tag.toLowerCase().includes(q) ||
          service.legalAct.toLowerCase().includes(q)
        );
      }

      return true;
    });

    if (sortOption === 'alphabetical') {
      list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortOption === 'price_low') {
      list = [...list].sort((a, b) => (a.priceNumeric || Number.MAX_SAFE_INTEGER) - (b.priceNumeric || Number.MAX_SAFE_INTEGER));
    } else if (sortOption === 'price_high') {
      list = [...list].sort((a, b) => b.priceNumeric - a.priceNumeric);
    }

    return list;
  }, [services, searchQuery, selectedCategory, sortOption]);

  const cycleSort = () =>
    setSortOption((current) => {
      const i = SORT_CYCLE.indexOf(current);
      return SORT_CYCLE[(i + 1) % SORT_CYCLE.length];
    });

  const renderHeader = () => (
    <View style={styles.header}>
      <Text style={styles.title}>Legal documents</Text>

      <View style={styles.search}>
        <Icon name="search" size={24} color={LX.inkMuted} />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search by service or act"
          placeholderTextColor={LX.inkMuted}
          accessibilityLabel="Search document services"
          style={styles.searchInput}
          returnKeyType="search"
        />
      </View>

      {categories.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filters}
        >
          {categories.map((category) => {
            const selected = selectedCategory === category;
            return (
              <Pressable
                key={category}
                onPress={() => setSelectedCategory(selected ? 'All' : category)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={tagText(category)}
                style={[styles.chip, selected ? styles.chipOn : styles.chipOff]}
              >
                <Text style={[styles.chipText, selected && styles.chipTextOn]} numberOfLines={1}>
                  {tagText(category)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      <HowItWorks />

      <View style={styles.resultRow}>
        <Text style={styles.resultCount}>
          {filteredServices.length} {filteredServices.length === 1 ? 'service' : 'services'}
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

  const renderItem: ListRenderItem<ServiceCardData> = ({ item, index }) => (
    <Animated.View entering={entering(index)}>
      <ServiceCard
        title={item.title}
        description={item.description}
        priceLine={item.priceLine}
        tag={tagText(item.tag)}
        tone={CARD_TONES[index % CARD_TONES.length]}
        onPress={() => router.push(`/(tabs)/documentation/${item.slug}` as Href)}
        testID={`service-card-${item.slug}`}
      />
    </Animated.View>
  );

  return (
    <SafeScreenWrapper edges={['top', 'left', 'right']}>
      {isLoading ? (
        <View style={styles.skeletonPadding}>
          <SkeletonList count={4} />
        </View>
      ) : error ? (
        <ErrorState title="Could not load services" description={error} onRetry={retry} />
      ) : (
        <Animated.FlatList
          data={filteredServices}
          renderItem={renderItem}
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
              title="No services found"
              description={`No document service matches "${searchQuery || selectedCategory}".`}
              icon="document"
              actionLabel="Reset filters"
              onActionPress={() => {
                setSearchQuery('');
                setSelectedCategory('All');
                setSortOption('default');
              }}
            />
          }
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeScreenWrapper>
  );
}

const styles = StyleSheet.create({
  listContent: { paddingHorizontal: 20, paddingBottom: 24 },
  skeletonPadding: { paddingHorizontal: 20, paddingTop: 24 },

  header: { gap: 16, paddingTop: 24, paddingBottom: 16 },
  title: { ...LXType.display, color: LX.ink },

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
    justifyContent: 'center',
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
