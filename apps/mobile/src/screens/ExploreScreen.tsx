import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View
} from 'react-native';
import {
  AlertCircle,
  ArrowUpDown,
  CheckCircle2,
  Clock,
  Compass,
  Search,
  SlidersHorizontal,
  X
} from 'lucide-react-native';
import { CategoryDto, DiscoveryPostDto, PostMode } from '@nxtopp/shared';
import { MobileApi } from '../services/api';
import { DiscoveryCard } from '../components/DiscoveryCard';
import {
  AppBadge,
  AppButton,
  AppCard,
  AppEmptyState,
  AppIconButton,
  AppSkeleton,
  AppText
} from '../components/ui';
import { colors, radius, shadows, sizes, spacing, typography } from '../theme';
import { ExploreParams, StudentNavigation } from '../navigation/types';
import { SavedEvents } from '../services/savedEvents';
import {
  appendPageResults,
  buildExploreQueryParams,
  ExploreSortBy,
  resetExploreFilters,
  shouldLoadMore
} from '../services/explore';

interface ExploreScreenProps {
  navigation: StudentNavigation;
  route?: { params?: ExploreParams };
}

const OPPORTUNITY_TYPES = [
  { label: 'All Types', value: '' },
  { label: 'Internships', value: 'INTERNSHIP' },
  { label: 'Fellowships', value: 'FELLOWSHIP' },
  { label: 'Hackathons', value: 'HACKATHON' },
  { label: 'Research', value: 'RESEARCH_GRANT' },
  { label: 'Scholarships', value: 'SCHOLARSHIP' },
  { label: 'Competitions', value: 'COMPETITION' },
  { label: 'Workshops', value: 'WORKSHOP' },
  { label: 'Conferences', value: 'CONFERENCE' }
];

const MODE_OPTIONS = [
  { label: 'All Modes', value: '' },
  { label: 'Remote / Online', value: PostMode.ONLINE },
  { label: 'In-Person', value: PostMode.IN_PERSON },
  { label: 'Hybrid', value: PostMode.HYBRID }
];

const SORT_OPTIONS: { label: string; value: ExploreSortBy }[] = [
  { label: 'Latest Verified', value: 'latest' },
  { label: 'Earliest Deadline', value: 'deadline' }
];

export const ExploreScreen: React.FC<ExploreScreenProps> = ({ navigation, route }) => {
  const initialSearchParam = route?.params?.initialSearch || '';
  const initialCategoryParam = route?.params?.categoryId || '';

  // Filter & Sort States
  const [search, setSearch] = useState(initialSearchParam);
  const [searchFocused, setSearchFocused] = useState(false);
  const [selectedType, setSelectedType] = useState<string>('');
  const [selectedMode, setSelectedMode] = useState<string>('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(initialCategoryParam);
  const [closingSoon, setClosingSoon] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<ExploreSortBy>('latest');
  const [categories, setCategories] = useState<CategoryDto[]>([]);

  // Modal Draft Filter States
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [draftType, setDraftType] = useState('');
  const [draftMode, setDraftMode] = useState('');
  const [draftCategoryId, setDraftCategoryId] = useState(initialCategoryParam);
  const [draftClosingSoon, setDraftClosingSoon] = useState(false);
  const [draftSortBy, setDraftSortBy] = useState<ExploreSortBy>('latest');

  // List & Pagination States
  const [posts, setPosts] = useState<DiscoveryPostDto[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [initialError, setInitialError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  // Saved bookmark tracking
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());

  // Query identity ref to prevent race conditions / stale out-of-order responses
  const queryIdRef = useRef(0);
  const hasMountedRef = useRef(false);

  // Load available categories
  useEffect(() => {
    let mounted = true;
    MobileApi.getCategories()
      .then((res) => {
        if (mounted && res.success && res.data) {
          setCategories(res.data);
        }
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, []);

  // Sync route navigation parameters from Home
  useEffect(() => {
    if (route?.params?.initialSearch !== undefined) {
      setSearch(route.params.initialSearch);
    }
    if (route?.params?.categoryId !== undefined) {
      setSelectedCategoryId(route.params.categoryId);
    }
  }, [route?.params?.initialSearch, route?.params?.categoryId]);

  // Subscribe to cross-screen saved events
  useEffect(() => {
    const unsubscribe = SavedEvents.subscribe((postId, isSaved) => {
      setSavedIds((prev) => {
        const next = new Set(prev);
        if (isSaved) next.add(postId);
        else next.delete(postId);
        return next;
      });
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, isSaved } : p)));
    });
    return unsubscribe;
  }, []);

  const fetchDiscoveries = useCallback(
    async (
      targetPage: number = 1,
      isRefresh: boolean = false,
      isLoadMore: boolean = false,
      overrideState?: Partial<{
        search: string;
        selectedType: string;
        selectedMode: string;
        selectedCategoryId: string;
        closingSoon: boolean;
        sortBy: ExploreSortBy;
      }>
    ) => {
      const currentQueryId = ++queryIdRef.current;

      if (isLoadMore) {
        setLoadingMore(true);
        setPageError(null);
      } else if (isRefresh) {
        setRefreshing(true);
        setInitialError(null);
        setPageError(null);
      } else {
        setLoading(true);
        setInitialError(null);
        setPageError(null);
      }

      try {
        const queryParams = buildExploreQueryParams({
          page: targetPage,
          limit: 20,
          search: overrideState?.search ?? search,
          selectedType: overrideState?.selectedType ?? selectedType,
          selectedMode: overrideState?.selectedMode ?? selectedMode,
          selectedCategoryId: overrideState?.selectedCategoryId ?? selectedCategoryId,
          closingSoon: overrideState?.closingSoon ?? closingSoon,
          sortBy: overrideState?.sortBy ?? sortBy
        });
        const res = await MobileApi.getPosts(queryParams);

        if (currentQueryId !== queryIdRef.current) return;

        if (res.success && res.data) {
          const newItems = res.data;
          const newTotal = res.meta?.total ?? newItems.length;
          const newTotalPages = res.meta?.totalPages ?? 1;

          setTotal(newTotal);
          setTotalPages(newTotalPages);
          setPage(targetPage);

          setSavedIds((prev) => {
            const updated = new Set(prev);
            newItems.forEach((p) => {
              if (p.isSaved) updated.add(p.id);
            });
            return updated;
          });

          if (isLoadMore) {
            setPosts((prev) => appendPageResults(prev, newItems));
          } else {
            setPosts(newItems);
          }
        } else {
          const errorMsg = res.error?.message || 'Could not load discoveries from server.';
          if (isLoadMore) {
            setPageError(errorMsg);
          } else {
            setInitialError(errorMsg);
          }
        }
      } catch {
        if (currentQueryId !== queryIdRef.current) return;
        const networkMsg = 'Network connection error. Please check your internet.';
        if (isLoadMore) {
          setPageError(networkMsg);
        } else {
          setInitialError(networkMsg);
        }
      } finally {
        if (currentQueryId === queryIdRef.current) {
          setLoading(false);
          setLoadingMore(false);
          setRefreshing(false);
        }
      }
    },
    [search, selectedType, selectedMode, selectedCategoryId, closingSoon, sortBy]
  );

  // Re-fetch immediately when filter/sort controls change
  useEffect(() => {
    fetchDiscoveries(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedType, selectedMode, selectedCategoryId, closingSoon, sortBy]);

  // Debounced search after initial mount
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    const timer = setTimeout(() => {
      fetchDiscoveries(1);
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const handleSearchSubmit = () => {
    fetchDiscoveries(1);
  };

  const handleClearSearch = () => {
    setSearch('');
  };

  const handleRefresh = () => {
    fetchDiscoveries(1, true);
  };

  const handleLoadMore = () => {
    if (!shouldLoadMore(loading, loadingMore, page, totalPages)) return;
    fetchDiscoveries(page + 1, false, true);
  };

  const handleResetFilters = () => {
    const defaults = resetExploreFilters();
    setSearch(defaults.search);
    setSelectedType(defaults.selectedType);
    setSelectedMode(defaults.selectedMode);
    setSelectedCategoryId(defaults.selectedCategoryId);
    setClosingSoon(Boolean(defaults.closingSoon));
    setSortBy(defaults.sortBy || 'latest');
    fetchDiscoveries(1, false, false, {
      search: defaults.search,
      selectedType: defaults.selectedType,
      selectedMode: defaults.selectedMode,
      selectedCategoryId: defaults.selectedCategoryId,
      closingSoon: Boolean(defaults.closingSoon),
      sortBy: defaults.sortBy || 'latest'
    });
  };

  const openFilterModal = () => {
    setDraftType(selectedType);
    setDraftMode(selectedMode);
    setDraftCategoryId(selectedCategoryId);
    setDraftClosingSoon(closingSoon);
    setDraftSortBy(sortBy);
    setFilterModalVisible(true);
  };

  const applyFilters = () => {
    setSelectedType(draftType);
    setSelectedMode(draftMode);
    setSelectedCategoryId(draftCategoryId);
    setClosingSoon(draftClosingSoon);
    setSortBy(draftSortBy);
    setFilterModalVisible(false);
  };

  const resetDraftFilters = () => {
    setDraftType('');
    setDraftMode('');
    setDraftCategoryId('');
    setDraftClosingSoon(false);
    setDraftSortBy('latest');
  };

  const handleToggleSort = () => {
    setSortBy((prev) => (prev === 'latest' ? 'deadline' : 'latest'));
  };

  const handleToggleSave = async (post: DiscoveryPostDto) => {
    const isCurrentlySaved = savedIds.has(post.id) || Boolean(post.isSaved);
    const nextSaved = !isCurrentlySaved;

    setSavedIds((prev) => {
      const updated = new Set(prev);
      if (nextSaved) updated.add(post.id);
      else updated.delete(post.id);
      return updated;
    });

    try {
      const res = nextSaved ? await MobileApi.savePost(post.id) : await MobileApi.unsavePost(post.id);
      if (!res.success) {
        setSavedIds((prev) => {
          const reverted = new Set(prev);
          if (isCurrentlySaved) reverted.add(post.id);
          else reverted.delete(post.id);
          return reverted;
        });
      }
    } catch {
      setSavedIds((prev) => {
        const reverted = new Set(prev);
        if (isCurrentlySaved) reverted.add(post.id);
        else reverted.delete(post.id);
        return reverted;
      });
    }
  };

  const activeCategory = categories.find((c) => c.id === selectedCategoryId);
  const activeTypeOption = OPPORTUNITY_TYPES.find((t) => t.value === selectedType && t.value !== '');
  const activeModeOption = MODE_OPTIONS.find((m) => m.value === selectedMode && m.value !== '');

  const activeFilterCount = [
    selectedType,
    selectedMode,
    selectedCategoryId,
    closingSoon ? 'closingSoon' : ''
  ].filter(Boolean).length;

  const hasActiveFilters = Boolean(
    search.trim() || selectedType || selectedMode || selectedCategoryId || closingSoon
  );

  const renderSkeletonList = () => (
    <View style={styles.skeletonList}>
      {[0, 1, 2, 3].map((idx) => (
        <AppCard key={idx} variant="elevated" padding="md" shadow="xs" style={styles.skeletonCard}>
          <View style={styles.skeletonBadgeRow}>
            <AppSkeleton width={80} height={20} borderRadius={radius.xs} />
            <AppSkeleton width={64} height={20} borderRadius={radius.xs} />
          </View>
          <AppSkeleton width="86%" height={20} style={styles.skeletonLine} />
          <AppSkeleton width="44%" height={14} style={styles.skeletonLine} />
          <AppSkeleton width="100%" height={34} style={styles.skeletonLine} />
        </AppCard>
      ))}
    </View>
  );

  const renderFooter = () => {
    if (posts.length === 0) return null;

    if (loadingMore) {
      return (
        <View style={styles.footerContainer}>
          <AppCard variant="elevated" padding="md" shadow="xs" style={styles.skeletonCard}>
            <AppSkeleton width="72%" height={18} style={styles.skeletonLine} />
            <AppSkeleton width="40%" height={14} />
          </AppCard>
        </View>
      );
    }

    if (pageError) {
      return (
        <View style={styles.footerContainer}>
          <AppCard variant="outlined" padding="md">
            <AppText variant="bodySmall" color="danger" align="center" style={styles.footerErrorText}>
              {pageError}
            </AppText>
            <AppButton
              label="Retry Loading More"
              onPress={handleLoadMore}
              variant="outline"
              size="sm"
            />
          </AppCard>
        </View>
      );
    }

    if (page < totalPages) {
      return (
        <View style={styles.footerContainer}>
          <AppButton
            label={`Load More (${page} of ${totalPages})`}
            onPress={handleLoadMore}
            variant="outline"
            size="sm"
            accessibilityLabel={`Load more opportunities, page ${page + 1} of ${totalPages}`}
          />
        </View>
      );
    }

    return (
      <View style={styles.endOfResultsRow}>
        <CheckCircle2 size={15} color={colors.success} strokeWidth={2.2} />
        <AppText variant="caption" color="textMuted">
          You've viewed all {total} verified opportunities
        </AppText>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Editorial Header */}
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={styles.titleBlock}>
            <AppText variant="h1" color="textPrimary">
              Explore opportunities
            </AppText>
            <AppText variant="bodySmall" color="textSecondary" style={styles.subtitle}>
              Find something worth your next step.
            </AppText>
          </View>
          {!loading ? (
            <AppBadge
              label={`${total} open`}
              variant="secondary"
              size="md"
              style={styles.totalBadge}
            />
          ) : null}
        </View>

        {/* Elevated White Search Surface */}
        <View style={[styles.searchBox, searchFocused && styles.searchBoxFocused]}>
          <Search size={18} color={colors.textSecondary} strokeWidth={2} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search internships, grants, research..."
            placeholderTextColor={colors.textMuted}
            value={search}
            onChangeText={setSearch}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            onSubmitEditing={handleSearchSubmit}
            returnKeyType="search"
            accessibilityLabel="Search opportunities"
          />
          {search.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search text"
              onPress={handleClearSearch}
              style={styles.clearSearchBtn}
              hitSlop={spacing.s8}
            >
              <X size={16} color={colors.textMuted} strokeWidth={2} />
            </Pressable>
          ) : null}
        </View>

        {/* Horizontally Scrollable Category Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryScroll}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="All categories"
            accessibilityState={{ selected: selectedCategoryId === '' }}
            style={({ pressed }) => [
              styles.categoryChip,
              selectedCategoryId === '' && styles.categoryChipActive,
              pressed && styles.pressed
            ]}
            onPress={() => setSelectedCategoryId('')}
          >
            <AppText
              variant="label"
              color={selectedCategoryId === '' ? 'onPrimary' : 'textPrimary'}
            >
              All
            </AppText>
          </Pressable>

          {categories.map((cat) => {
            const isSelected = selectedCategoryId === cat.id;
            return (
              <Pressable
                key={cat.id}
                accessibilityRole="button"
                accessibilityLabel={`Filter by ${cat.name}`}
                accessibilityState={{ selected: isSelected }}
                style={({ pressed }) => [
                  styles.categoryChip,
                  isSelected && styles.categoryChipActive,
                  pressed && styles.pressed
                ]}
                onPress={() => setSelectedCategoryId(isSelected ? '' : cat.id)}
              >
                <AppText
                  variant="label"
                  color={isSelected ? 'onPrimary' : 'textPrimary'}
                  numberOfLines={1}
                >
                  {cat.name}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Filter & Sort Toolbar */}
        <View style={styles.toolbarRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Open filters, ${activeFilterCount} active`}
            style={({ pressed }) => [
              styles.toolbarBtn,
              activeFilterCount > 0 && styles.toolbarBtnActive,
              pressed && styles.pressed
            ]}
            onPress={openFilterModal}
          >
            <SlidersHorizontal
              size={15}
              color={activeFilterCount > 0 ? colors.onPrimary : colors.primary}
              strokeWidth={2}
            />
            <AppText
              variant="label"
              color={activeFilterCount > 0 ? 'onPrimary' : 'textPrimary'}
            >
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </AppText>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Closing soon filter, ${closingSoon ? 'enabled' : 'disabled'}`}
            accessibilityState={{ selected: closingSoon }}
            style={({ pressed }) => [
              styles.toolbarBtn,
              closingSoon && styles.toolbarBtnWarning,
              pressed && styles.pressed
            ]}
            onPress={() => setClosingSoon((prev) => !prev)}
          >
            <Clock
              size={15}
              color={closingSoon ? colors.warning : colors.textSecondary}
              strokeWidth={2}
            />
            <AppText
              variant="label"
              color={closingSoon ? 'warning' : 'textSecondary'}
            >
              Closing Soon
            </AppText>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Sort by ${sortBy === 'latest' ? 'Latest' : 'Deadline'}`}
            style={({ pressed }) => [styles.toolbarBtn, pressed && styles.pressed]}
            onPress={handleToggleSort}
          >
            <ArrowUpDown size={15} color={colors.primary} strokeWidth={2} />
            <AppText variant="label" color="textPrimary">
              {sortBy === 'latest' ? 'Latest' : 'Deadline'}
            </AppText>
          </Pressable>
        </View>

        {/* Active Filter Chips */}
        {hasActiveFilters ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.activeChipsScroll}
          >
            {activeTypeOption ? (
              <Pressable
                style={styles.activeChip}
                onPress={() => setSelectedType('')}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${activeTypeOption.label} filter`}
              >
                <AppText variant="caption" color="primary" style={styles.activeChipText}>
                  {activeTypeOption.label}
                </AppText>
                <X size={13} color={colors.primary} strokeWidth={2.2} />
              </Pressable>
            ) : null}

            {activeModeOption ? (
              <Pressable
                style={styles.activeChip}
                onPress={() => setSelectedMode('')}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${activeModeOption.label} filter`}
              >
                <AppText variant="caption" color="primary" style={styles.activeChipText}>
                  {activeModeOption.label}
                </AppText>
                <X size={13} color={colors.primary} strokeWidth={2.2} />
              </Pressable>
            ) : null}

            {activeCategory ? (
              <Pressable
                style={styles.activeChip}
                onPress={() => setSelectedCategoryId('')}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${activeCategory.name} filter`}
              >
                <AppText variant="caption" color="primary" style={styles.activeChipText}>
                  {activeCategory.name}
                </AppText>
                <X size={13} color={colors.primary} strokeWidth={2.2} />
              </Pressable>
            ) : null}

            <Pressable
              style={styles.resetChip}
              onPress={handleResetFilters}
              accessibilityRole="button"
              accessibilityLabel="Reset all filters"
            >
              <AppText variant="caption" color="accentDark" style={styles.resetChipText}>
                Reset all
              </AppText>
            </Pressable>
          </ScrollView>
        ) : null}
      </View>

      {/* Main Results Area */}
      {loading ? (
        <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
          {renderSkeletonList()}
        </ScrollView>
      ) : initialError ? (
        <View style={styles.stateContainer}>
          <AppCard variant="outlined" padding="lg">
            <AppEmptyState
              icon={<AlertCircle size={26} color={colors.danger} strokeWidth={1.8} />}
              title="Unable to Load Discoveries"
              description={initialError}
              actionLabel="Retry Connection"
              onAction={() => fetchDiscoveries(1)}
            />
          </AppCard>
        </View>
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={[colors.primary, colors.accent]}
              tintColor={colors.primary}
            />
          }
          renderItem={({ item }) => (
            <DiscoveryCard
              post={item}
              isSaved={savedIds.has(item.id) || Boolean(item.isSaved)}
              onSave={() => handleToggleSave(item)}
              onPress={() => navigation.navigate('DiscoveryDetail', { id: item.id })}
            />
          )}
          ListEmptyComponent={
            <View style={styles.stateContainer}>
              <AppCard variant="elevated" padding="lg" shadow="sm">
                <AppEmptyState
                  icon={<Compass size={26} color={colors.primary} strokeWidth={1.8} />}
                  title={
                    search.trim()
                      ? 'No search matches'
                      : hasActiveFilters
                        ? 'No matching opportunities'
                        : 'No opportunities found'
                  }
                  description={
                    hasActiveFilters
                      ? 'Try clearing or adjusting your active filters and search keywords.'
                      : 'Verified opportunities will appear here as Campus Ambassadors publish them.'
                  }
                  actionLabel={hasActiveFilters ? 'Reset All Filters' : 'Refresh Feed'}
                  onAction={hasActiveFilters ? handleResetFilters : handleRefresh}
                />
              </AppCard>
            </View>
          }
          ListFooterComponent={renderFooter}
        />
      )}

      {/* Filter & Sort Modal */}
      <Modal
        visible={filterModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.filterSheet}>
            <View style={styles.filterSheetHeader}>
              <View>
                <AppText variant="h3" color="textPrimary">
                  Filters & Sort
                </AppText>
                <AppText variant="bodySmall" color="textSecondary">
                  Refine verified opportunities
                </AppText>
              </View>
              <AppIconButton
                icon={<X size={20} color={colors.textPrimary} strokeWidth={2} />}
                onPress={() => setFilterModalVisible(false)}
                accessibilityLabel="Close filters"
                variant="subtle"
              />
            </View>

            <ScrollView
              contentContainerStyle={styles.filterSheetContent}
              showsVerticalScrollIndicator={false}
            >
              <AppText variant="label" color="textSecondary" style={styles.filterGroupTitle}>
                SORT BY
              </AppText>
              <View style={styles.filterOptionGrid}>
                {SORT_OPTIONS.map((item) => {
                  const active = draftSortBy === item.value;
                  return (
                    <Pressable
                      key={item.value}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={[styles.filterOption, active && styles.filterOptionActive]}
                      onPress={() => setDraftSortBy(item.value)}
                    >
                      <AppText
                        variant="label"
                        color={active ? 'onPrimary' : 'textPrimary'}
                      >
                        {item.label}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>

              <AppText variant="label" color="textSecondary" style={styles.filterGroupTitle}>
                OPPORTUNITY TYPE
              </AppText>
              <View style={styles.filterOptionGrid}>
                {OPPORTUNITY_TYPES.map((item) => {
                  const active = draftType === item.value;
                  return (
                    <Pressable
                      key={item.value || 'all-types'}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={[styles.filterOption, active && styles.filterOptionActive]}
                      onPress={() => setDraftType(item.value)}
                    >
                      <AppText
                        variant="label"
                        color={active ? 'onPrimary' : 'textPrimary'}
                      >
                        {item.label}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>

              <AppText variant="label" color="textSecondary" style={styles.filterGroupTitle}>
                MODE
              </AppText>
              <View style={styles.filterOptionGrid}>
                {MODE_OPTIONS.map((item) => {
                  const active = draftMode === item.value;
                  return (
                    <Pressable
                      key={item.value || 'all-modes'}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={[styles.filterOption, active && styles.filterOptionActive]}
                      onPress={() => setDraftMode(item.value)}
                    >
                      <AppText
                        variant="label"
                        color={active ? 'onPrimary' : 'textPrimary'}
                      >
                        {item.label}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>

              <AppText variant="label" color="textSecondary" style={styles.filterGroupTitle}>
                DEADLINE
              </AppText>
              <View style={styles.filterOptionGrid}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: !draftClosingSoon }}
                  style={[styles.filterOption, !draftClosingSoon && styles.filterOptionActive]}
                  onPress={() => setDraftClosingSoon(false)}
                >
                  <AppText
                    variant="label"
                    color={!draftClosingSoon ? 'onPrimary' : 'textPrimary'}
                  >
                    All Deadlines
                  </AppText>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: draftClosingSoon }}
                  style={[styles.filterOption, draftClosingSoon && styles.filterOptionActive]}
                  onPress={() => setDraftClosingSoon(true)}
                >
                  <AppText
                    variant="label"
                    color={draftClosingSoon ? 'onPrimary' : 'textPrimary'}
                  >
                    Closing Soon (14 days)
                  </AppText>
                </Pressable>
              </View>

              <AppText variant="label" color="textSecondary" style={styles.filterGroupTitle}>
                CATEGORY
              </AppText>
              <View style={styles.filterOptionGrid}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: draftCategoryId === '' }}
                  style={[styles.filterOption, draftCategoryId === '' && styles.filterOptionActive]}
                  onPress={() => setDraftCategoryId('')}
                >
                  <AppText
                    variant="label"
                    color={draftCategoryId === '' ? 'onPrimary' : 'textPrimary'}
                  >
                    All Categories
                  </AppText>
                </Pressable>
                {categories.map((category) => {
                  const active = draftCategoryId === category.id;
                  return (
                    <Pressable
                      key={category.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={[styles.filterOption, active && styles.filterOptionActive]}
                      onPress={() => setDraftCategoryId(category.id)}
                    >
                      <AppText
                        variant="label"
                        color={active ? 'onPrimary' : 'textPrimary'}
                        numberOfLines={1}
                      >
                        {category.name}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            <View style={styles.filterSheetActions}>
              <AppButton
                label="Reset"
                onPress={resetDraftFilters}
                variant="outline"
                style={styles.sheetActionBtn}
              />
              <AppButton
                label="Apply Filters"
                onPress={applyFilters}
                variant="primary"
                style={styles.sheetActionBtn}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background
  },
  header: {
    paddingTop: spacing.s16,
    paddingBottom: spacing.s8,
    backgroundColor: colors.background
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.s20,
    marginBottom: spacing.s12,
    gap: spacing.s12
  },
  titleBlock: {
    flex: 1
  },
  subtitle: {
    marginTop: 2
  },
  totalBadge: {
    marginTop: spacing.s4
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginHorizontal: spacing.s20,
    paddingHorizontal: spacing.s16,
    minHeight: sizes.inputHeight,
    marginBottom: spacing.s12,
    ...shadows.sm
  },
  searchBoxFocused: {
    borderColor: colors.primaryLight
  },
  searchInput: {
    flex: 1,
    minHeight: sizes.inputHeight - 4,
    marginLeft: spacing.s12,
    color: colors.textPrimary,
    ...typography.body
  },
  clearSearchBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center'
  },
  categoryScroll: {
    paddingHorizontal: spacing.s20,
    gap: spacing.s8,
    paddingBottom: spacing.s12
  },
  categoryChip: {
    minHeight: 40,
    paddingHorizontal: spacing.s16,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center'
  },
  categoryChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.s20,
    gap: spacing.s8,
    marginBottom: spacing.s8
  },
  toolbarBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: spacing.s12,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border
  },
  toolbarBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  toolbarBtnWarning: {
    backgroundColor: colors.warningSurface,
    borderColor: colors.warning
  },
  activeChipsScroll: {
    paddingHorizontal: spacing.s20,
    gap: spacing.s8,
    paddingTop: spacing.s4,
    paddingBottom: spacing.s4
  },
  activeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.secondary,
    paddingHorizontal: spacing.s12,
    paddingVertical: 6,
    borderRadius: radius.full
  },
  activeChipText: {
    fontWeight: '600'
  },
  resetChip: {
    justifyContent: 'center',
    paddingHorizontal: spacing.s8,
    paddingVertical: 6
  },
  resetChipText: {
    fontWeight: '700'
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }]
  },
  listContent: {
    paddingHorizontal: spacing.s20,
    paddingTop: spacing.s8,
    paddingBottom: spacing.s24
  },
  skeletonList: {
    paddingTop: spacing.s4
  },
  skeletonCard: {
    marginBottom: spacing.s12
  },
  skeletonBadgeRow: {
    flexDirection: 'row',
    gap: spacing.s8,
    marginBottom: spacing.s12
  },
  skeletonLine: {
    marginBottom: spacing.s8
  },
  stateContainer: {
    paddingHorizontal: spacing.s20,
    paddingTop: spacing.s16
  },
  footerContainer: {
    paddingVertical: spacing.s12
  },
  footerErrorText: {
    marginBottom: spacing.s12
  },
  endOfResultsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s8,
    paddingVertical: spacing.s16
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end'
  },
  filterSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    maxHeight: '85%',
    paddingTop: spacing.s20,
    ...shadows.lg
  },
  filterSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.s20,
    paddingBottom: spacing.s16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border
  },
  filterSheetContent: {
    paddingHorizontal: spacing.s20,
    paddingVertical: spacing.s16,
    paddingBottom: spacing.s24
  },
  filterGroupTitle: {
    letterSpacing: 0.7,
    marginBottom: spacing.s8,
    marginTop: spacing.s12
  },
  filterOptionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s8,
    marginBottom: spacing.s8
  },
  filterOption: {
    minHeight: 40,
    paddingHorizontal: spacing.s16,
    paddingVertical: spacing.s8,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center'
  },
  filterOptionActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  filterSheetActions: {
    flexDirection: 'row',
    gap: spacing.s12,
    paddingHorizontal: spacing.s20,
    paddingVertical: spacing.s16,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface
  },
  sheetActionBtn: {
    flex: 1
  }
});
