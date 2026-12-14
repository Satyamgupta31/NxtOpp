import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View
} from 'react-native';
import {
  AlertCircle,
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  Briefcase,
  Clock,
  Code2,
  Compass,
  Folder,
  Microscope,
  Search,
  SlidersHorizontal,
  Users,
  X
} from 'lucide-react-native';
import {
  CategoryDto,
  DiscoveryPostDto,
  EligibilityState,
  MatchExplanationCode,
  RecommendedOpportunityDto
} from '@nxtopp/shared';
import { MobileApi } from '../services/api';
import { SavedEvents } from '../services/savedEvents';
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
import { StudentNavigation } from '../navigation/types';
import { useAuth } from '../auth/AuthContext';
import {
  formatUrgencyLabel,
  getClosingSoonOpportunities,
  getPersonalizedRecommendations
} from '../services/personalization';

interface HomeScreenProps {
  navigation: StudentNavigation;
}

function getCategoryIcon(slugOrName: string, color: string) {
  const key = slugOrName.toLowerCase();
  if (key.includes('intern')) return <Briefcase size={18} color={color} strokeWidth={2} />;
  if (key.includes('hack') || key.includes('code')) return <Code2 size={18} color={color} strokeWidth={2} />;
  if (key.includes('research') || key.includes('grant')) return <Microscope size={18} color={color} strokeWidth={2} />;
  if (key.includes('fellow') || key.includes('scholar') || key.includes('award')) {
    return <Award size={18} color={color} strokeWidth={2} />;
  }
  if (key.includes('workshop') || key.includes('bootcamp')) return <BookOpen size={18} color={color} strokeWidth={2} />;
  if (key.includes('conference')) return <Users size={18} color={color} strokeWidth={2} />;
  return <Folder size={18} color={color} strokeWidth={2} />;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({ navigation }) => {
  const { user, logout } = useAuth();
  const [recommendations, setRecommendations] = useState<RecommendedOpportunityDto[]>([]);
  const [isFeedPersonalized, setIsFeedPersonalized] = useState(false);
  const [allPosts, setAllPosts] = useState<DiscoveryPostDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveActionError, setSaveActionError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [inFlightSaveId, setInFlightSaveId] = useState<string | null>(null);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const [recsRes, postsRes, categoriesRes, savedRes, notifRes] = await Promise.all([
        MobileApi.getRecommendations({ limit: 10 }),
        MobileApi.getPosts({ limit: 40 }),
        MobileApi.getCategories(),
        MobileApi.getSavedPosts().catch(() => ({ success: false, data: [] })),
        MobileApi.getUnreadCount().catch(() => ({ success: false, data: { unreadCount: 0 } }))
      ]);

      if (notifRes && notifRes.success && notifRes.data) {
        setUnreadNotifCount(notifRes.data.unreadCount || 0);
      }

      if (postsRes.success && postsRes.data) {
        setAllPosts(postsRes.data);
      } else {
        setError(postsRes.error?.message || 'Unable to load opportunities at this time.');
      }

      const authFailure =
        recsRes.error?.code &&
        ['UNAUTHORIZED', 'INVALID_SESSION', 'USER_NOT_FOUND', 'ACCOUNT_SUSPENDED'].includes(
          recsRes.error.code
        );
      if (!recsRes.success && authFailure) {
        await logout();
        return;
      }

      if (recsRes && recsRes.success && Array.isArray(recsRes.data)) {
        setRecommendations(recsRes.data);
        setIsFeedPersonalized(Boolean(recsRes.meta?.isPersonalized));
      } else if (postsRes.success && postsRes.data) {
        const clientScored = getPersonalizedRecommendations(
          postsRes.data,
          user?.profile || null,
          6
        );
        setRecommendations(
          clientScored.map((cr) => ({
            post: cr.post,
            matchScore: cr.score,
            matchReasons: cr.matchReasons.map((r) => ({
              code: MatchExplanationCode.INTEREST_MATCH,
              reason: r
            })),
            eligibilityState: EligibilityState.UNKNOWN,
            isPersonalized: cr.score > 0
          }))
        );
        setIsFeedPersonalized(clientScored.some((cr) => cr.score > 0));
      }

      if (categoriesRes.success && categoriesRes.data) {
        setCategories(categoriesRes.data);
      }

      const initialSaved = new Set<string>();
      if (savedRes.success && Array.isArray(savedRes.data)) {
        savedRes.data.forEach((item: any) => {
          if (item.post?.id) initialSaved.add(item.post.id);
        });
      }
      if (postsRes.success && Array.isArray(postsRes.data)) {
        postsRes.data.forEach((p) => {
          if (p.isSaved) initialSaved.add(p.id);
        });
      }
      if (recsRes && recsRes.success && Array.isArray(recsRes.data)) {
        recsRes.data.forEach((item) => {
          if (item.post.isSaved) initialSaved.add(item.post.id);
        });
      }
      setSavedIds(initialSaved);
    } catch {
      setError('Network connection failed. Please check your connection and retry.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [logout, user?.profile]);

  useEffect(() => {
    loadData();
  }, [loadData, user?.updatedAt]);

  useEffect(() => {
    const unsubscribe = SavedEvents.subscribe((postId, nextSaved) => {
      setSavedIds((prev) => {
        const updated = new Set(prev);
        if (nextSaved) updated.add(postId);
        else updated.delete(postId);
        return updated;
      });
    });
    return unsubscribe;
  }, []);

  const handleRefresh = () => {
    if (refreshing || loading) return;
    setRefreshing(true);
    setSaveActionError(null);
    loadData();
  };

  const handleSearchSubmit = () => {
    const trimmed = searchQuery.trim();
    if (trimmed) {
      navigation.navigate('Explore', { initialSearch: trimmed });
    } else {
      navigation.navigate('Explore');
    }
  };

  const handleToggleSave = async (post: DiscoveryPostDto) => {
    if (inFlightSaveId === post.id) return;
    setSaveActionError(null);
    setInFlightSaveId(post.id);

    const isCurrentlySaved = savedIds.has(post.id);
    const nextSaved = !isCurrentlySaved;

    setSavedIds((prev) => {
      const updated = new Set(prev);
      if (nextSaved) updated.add(post.id);
      else updated.delete(post.id);
      return updated;
    });

    try {
      const response = nextSaved
        ? await MobileApi.savePost(post.id)
        : await MobileApi.unsavePost(post.id);

      if (!response.success) {
        setSavedIds((prev) => {
          const reverted = new Set(prev);
          if (isCurrentlySaved) reverted.add(post.id);
          else reverted.delete(post.id);
          return reverted;
        });
        setSaveActionError(
          response.error?.message || 'Could not update bookmark. Please try again.'
        );
      }
    } catch {
      setSavedIds((prev) => {
        const reverted = new Set(prev);
        if (isCurrentlySaved) reverted.add(post.id);
        else reverted.delete(post.id);
        return reverted;
      });
      setSaveActionError('Network error while saving. Please check your connection.');
    } finally {
      setInFlightSaveId(null);
    }
  };

  const closingSoon = useMemo(() => {
    const recommendationIds = new Set(recommendations.map((item) => item.post.id));
    return getClosingSoonOpportunities(allPosts, new Date(), 30, 4).filter(
      (post) => !recommendationIds.has(post.id)
    );
  }, [allPosts, recommendations]);

  const recentOpportunities = useMemo(() => {
    const excludedIds = new Set([
      ...recommendations.map((item) => item.post.id),
      ...closingSoon.map((post) => post.id)
    ]);
    return [...allPosts]
      .filter((post) => !excludedIds.has(post.id))
      .sort(
        (a, b) =>
          new Date(b.publishedAt || b.createdAt).getTime() -
          new Date(a.publishedAt || a.createdAt).getTime()
      )
      .slice(0, 6);
  }, [allPosts, recommendations, closingSoon]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          colors={[colors.primary, colors.accent]}
          tintColor={colors.primary}
        />
      }
    >
      {/* Editorial Header & Personalized Greeting */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <View style={styles.brandEyebrow}>
            <View style={styles.brandDot} />
            <AppText variant="caption" color="primary" style={styles.brandLabel}>
              NXTOPP DISCOVERY
            </AppText>
          </View>
          <AppIconButton
            icon={<Bell size={20} color={colors.primary} strokeWidth={2} />}
            onPress={() => navigation.navigate('Notifications')}
            accessibilityLabel="View notifications"
            variant="surface"
            badgeCount={unreadNotifCount}
          />
        </View>

        <View style={styles.greetingBlock}>
          <AppText variant="bodySmall" color="textSecondary">
            {getGreeting()},
          </AppText>
          <AppText variant="h1" color="textPrimary" numberOfLines={1}>
            {user?.name || 'Student'}
          </AppText>
          <AppText variant="body" color="textSecondary" style={styles.tagline}>
            Curated internships, research grants, hackathons & fellowships.
          </AppText>
        </View>

        {/* Elevated Floating Search Surface */}
        <View style={[styles.searchBox, searchFocused && styles.searchBoxFocused]}>
          <Search size={18} color={colors.textSecondary} strokeWidth={2} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search internships, grants, research..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            onSubmitEditing={handleSearchSubmit}
            returnKeyType="search"
            accessibilityLabel="Search opportunities"
          />
          {searchQuery.trim().length > 0 ? (
            <Pressable
              onPress={() => setSearchQuery('')}
              style={styles.searchClearBtn}
              hitSlop={spacing.s8}
              accessibilityRole="button"
              accessibilityLabel="Clear search input"
            >
              <X size={16} color={colors.textMuted} strokeWidth={2} />
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={searchQuery.trim() ? 'Submit search' : 'Open Explore filters'}
            style={({ pressed }) => [styles.searchActionBtn, pressed && styles.pressed]}
            onPress={handleSearchSubmit}
          >
            {searchQuery.trim().length > 0 ? (
              <ArrowRight size={18} color={colors.onPrimary} strokeWidth={2.2} />
            ) : (
              <SlidersHorizontal size={17} color={colors.onPrimary} strokeWidth={2} />
            )}
          </Pressable>
        </View>
      </View>

      {/* Save Action Error Toast */}
      {saveActionError ? (
        <View style={styles.toastBanner} accessibilityRole="alert">
          <AlertCircle size={16} color={colors.danger} strokeWidth={2} />
          <AppText variant="bodySmall" color="danger" style={styles.toastText}>
            {saveActionError}
          </AppText>
          <Pressable
            onPress={() => setSaveActionError(null)}
            hitSlop={spacing.s8}
            accessibilityRole="button"
            accessibilityLabel="Dismiss error"
          >
            <X size={16} color={colors.danger} strokeWidth={2} />
          </Pressable>
        </View>
      ) : null}

      {/* Main Content */}
      {loading ? (
        <View style={styles.loadingWrapper}>
          <View style={styles.skeletonChipsRow}>
            <AppSkeleton width={110} height={74} borderRadius={radius.md} />
            <AppSkeleton width={120} height={74} borderRadius={radius.md} />
            <AppSkeleton width={120} height={74} borderRadius={radius.md} />
          </View>
          <AppSkeleton width={180} height={22} borderRadius={radius.xs} style={styles.skeletonHeading} />
          {[0, 1, 2].map((idx) => (
            <AppCard key={idx} variant="elevated" padding="md" shadow="xs" style={styles.skeletonCard}>
              <View style={styles.skeletonBadgeRow}>
                <AppSkeleton width={76} height={20} borderRadius={radius.xs} />
                <AppSkeleton width={60} height={20} borderRadius={radius.xs} />
              </View>
              <AppSkeleton width="88%" height={20} style={styles.skeletonLine} />
              <AppSkeleton width="48%" height={14} style={styles.skeletonLine} />
              <AppSkeleton width="100%" height={34} style={styles.skeletonLine} />
            </AppCard>
          ))}
        </View>
      ) : error ? (
        <View style={styles.stateContainer}>
          <AppCard variant="outlined" padding="lg">
            <AppEmptyState
              icon={<AlertCircle size={26} color={colors.danger} strokeWidth={1.8} />}
              title="Unable to Load Discoveries"
              description={error}
              actionLabel="Retry Connection"
              onAction={loadData}
            />
          </AppCard>
        </View>
      ) : allPosts.length === 0 ? (
        <View style={styles.stateContainer}>
          <AppCard variant="elevated" padding="lg" shadow="sm">
            <AppEmptyState
              icon={<Compass size={26} color={colors.primary} strokeWidth={1.8} />}
              title="No Opportunities Listed Yet"
              description="Campus Ambassadors are currently verifying incoming submissions. Check back shortly or browse Explore."
              actionLabel="Explore All Disciplines"
              onAction={() => navigation.navigate('Explore')}
            />
          </AppCard>
        </View>
      ) : (
        <View style={styles.content}>
          {/* Category Discovery */}
          <View style={styles.categorySection}>
            <View style={styles.sectionHeader}>
              <AppText variant="h4" color="textPrimary">
                Browse by Discipline
              </AppText>
              <Pressable
                onPress={() => navigation.navigate('Explore')}
                hitSlop={spacing.s8}
                style={styles.seeAllBtn}
                accessibilityRole="button"
                accessibilityLabel="Explore all disciplines"
              >
                <AppText variant="label" color="primary">
                  Explore all
                </AppText>
                <ArrowRight size={14} color={colors.primary} strokeWidth={2.2} />
              </Pressable>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryScrollContent}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="View all categories"
                style={({ pressed }) => [
                  styles.categoryCard,
                  styles.categoryCardAll,
                  pressed && styles.pressed
                ]}
                onPress={() => navigation.navigate('Explore')}
              >
                <View style={styles.categoryIconCircleAll}>
                  <Compass size={18} color={colors.primaryDark} strokeWidth={2} />
                </View>
                <AppText variant="label" color="onPrimary" numberOfLines={1}>
                  All Fields
                </AppText>
                <AppText variant="caption" color="secondary">
                  {allPosts.length} open
                </AppText>
              </Pressable>

              {categories.map((cat) => (
                <Pressable
                  key={cat.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Filter by ${cat.name}`}
                  style={({ pressed }) => [styles.categoryCard, pressed && styles.pressed]}
                  onPress={() => navigation.navigate('Explore', { categoryId: cat.id })}
                >
                  <View style={styles.categoryIconCircle}>
                    {getCategoryIcon(cat.slug || cat.name, colors.primary)}
                  </View>
                  <AppText variant="label" color="textPrimary" numberOfLines={1}>
                    {cat.name}
                  </AppText>
                  {cat.postCount !== undefined ? (
                    <AppText variant="caption" color="textMuted">
                      {cat.postCount} open
                    </AppText>
                  ) : null}
                </Pressable>
              ))}
            </ScrollView>
          </View>

          {/* Section 1: Recommended / Featured Opportunities */}
          <View style={styles.feedSection}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleBlock}>
                <AppText variant="h4" color="textPrimary">
                  {isFeedPersonalized ? 'Tailored for You' : 'Featured Opportunities'}
                </AppText>
                <AppText variant="bodySmall" color="textSecondary" style={styles.sectionSubtitle}>
                  {isFeedPersonalized
                    ? 'Matched with your academic profile, skills, and preferences'
                    : 'Complete your profile to unlock personalized discovery'}
                </AppText>
              </View>
              <Pressable
                onPress={() => navigation.navigate('Explore')}
                hitSlop={spacing.s8}
                style={styles.seeAllBtn}
                accessibilityRole="button"
                accessibilityLabel="See all recommended opportunities"
              >
                <AppText variant="label" color="primary">
                  See all
                </AppText>
                <ArrowRight size={14} color={colors.primary} strokeWidth={2.2} />
              </Pressable>
            </View>

            {recommendations.length > 0 ? (
              recommendations.map(({ post, matchReasons, eligibilityState }) => {
                const isSaved = savedIds.has(post.id);
                const primaryReason =
                  matchReasons.length > 0 ? matchReasons[0].reason : undefined;
                return (
                  <DiscoveryCard
                    key={post.id}
                    post={post}
                    matchReason={primaryReason}
                    eligibilityState={eligibilityState}
                    isSaved={isSaved}
                    onSave={() => handleToggleSave(post)}
                    onPress={() => navigation.navigate('DiscoveryDetail', { id: post.id })}
                  />
                );
              })
            ) : (
              <AppCard variant="tinted" padding="md">
                <AppText variant="bodySmall" color="textSecondary" align="center">
                  No active opportunities available right now. Check back soon!
                </AppText>
              </AppCard>
            )}
          </View>

          {/* Section 2: Closing Soon */}
          {closingSoon.length > 0 ? (
            <View style={styles.feedSection}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionTitleBlock}>
                  <View style={styles.urgentTitleRow}>
                    <AppText variant="h4" color="textPrimary">
                      Closing Soon
                    </AppText>
                    <AppBadge
                      label="Approaching"
                      variant="warning"
                      size="sm"
                      icon={<Clock size={11} color={colors.warning} strokeWidth={2.2} />}
                    />
                  </View>
                  <AppText variant="bodySmall" color="textSecondary" style={styles.sectionSubtitle}>
                    Upcoming application deadlines in the next 30 days
                  </AppText>
                </View>
                <Pressable
                  onPress={() => navigation.navigate('Explore')}
                  hitSlop={spacing.s8}
                  style={styles.seeAllBtn}
                  accessibilityRole="button"
                  accessibilityLabel="See all closing soon opportunities"
                >
                  <AppText variant="label" color="primary">
                    See all
                  </AppText>
                  <ArrowRight size={14} color={colors.primary} strokeWidth={2.2} />
                </Pressable>
              </View>

              {closingSoon.map((post) => {
                const isSaved = savedIds.has(post.id);
                const urgencyText = formatUrgencyLabel(post.deadline);
                return (
                  <DiscoveryCard
                    key={`urgent-${post.id}`}
                    post={post}
                    urgencyLabel={urgencyText}
                    isSaved={isSaved}
                    onSave={() => handleToggleSave(post)}
                    onPress={() => navigation.navigate('DiscoveryDetail', { id: post.id })}
                  />
                );
              })}
            </View>
          ) : null}

          {/* Section 3: Recently Verified Opportunities */}
          {recentOpportunities.length > 0 ? (
            <View style={styles.feedSection}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionTitleBlock}>
                  <AppText variant="h4" color="textPrimary">
                    Recently Verified
                  </AppText>
                  <AppText variant="bodySmall" color="textSecondary" style={styles.sectionSubtitle}>
                    Latest additions confirmed for accuracy & legitimate sources
                  </AppText>
                </View>
                <Pressable
                  onPress={() => navigation.navigate('Explore')}
                  hitSlop={spacing.s8}
                  style={styles.seeAllBtn}
                  accessibilityRole="button"
                  accessibilityLabel="View all recently verified opportunities"
                >
                  <AppText variant="label" color="primary">
                    View all
                  </AppText>
                  <ArrowRight size={14} color={colors.primary} strokeWidth={2.2} />
                </Pressable>
              </View>

              {recentOpportunities.map((post) => {
                const isSaved = savedIds.has(post.id);
                return (
                  <DiscoveryCard
                    key={`recent-${post.id}`}
                    post={post}
                    isSaved={isSaved}
                    onSave={() => handleToggleSave(post)}
                    onPress={() => navigation.navigate('DiscoveryDetail', { id: post.id })}
                  />
                );
              })}
            </View>
          ) : null}
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background
  },
  scrollContent: {
    paddingBottom: spacing.s24
  },
  header: {
    paddingHorizontal: spacing.s20,
    paddingTop: spacing.s16,
    paddingBottom: spacing.s12
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.s12
  },
  brandEyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s8,
    backgroundColor: colors.secondary,
    paddingHorizontal: spacing.s12,
    paddingVertical: 5,
    borderRadius: radius.full
  },
  brandDot: {
    width: 7,
    height: 7,
    borderRadius: radius.full,
    backgroundColor: colors.primary
  },
  brandLabel: {
    letterSpacing: 0.7,
    fontWeight: '700'
  },
  greetingBlock: {
    marginBottom: spacing.s16
  },
  tagline: {
    marginTop: spacing.s4
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingLeft: spacing.s16,
    paddingRight: spacing.s8,
    minHeight: sizes.inputHeight,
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
  searchClearBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center'
  },
  searchActionBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.s4
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }]
  },
  toastBanner: {
    marginHorizontal: spacing.s20,
    marginBottom: spacing.s12,
    backgroundColor: colors.dangerSurface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.s16,
    paddingVertical: spacing.s12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s8
  },
  toastText: {
    flex: 1
  },
  loadingWrapper: {
    paddingHorizontal: spacing.s20,
    paddingTop: spacing.s8
  },
  skeletonChipsRow: {
    flexDirection: 'row',
    gap: spacing.s12,
    marginBottom: spacing.s24
  },
  skeletonHeading: {
    marginBottom: spacing.s12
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
  content: {
    paddingTop: spacing.s8
  },
  categorySection: {
    marginBottom: spacing.s24
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.s20,
    marginBottom: spacing.s12,
    gap: spacing.s12
  },
  sectionTitleBlock: {
    flex: 1
  },
  sectionSubtitle: {
    marginTop: 2
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s4,
    minHeight: 32,
    paddingVertical: spacing.s4
  },
  categoryScrollContent: {
    paddingHorizontal: spacing.s20,
    gap: spacing.s12
  },
  categoryCard: {
    width: 124,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.s12,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.xs
  },
  categoryCardAll: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  categoryIconCircle: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.s8
  },
  categoryIconCircleAll: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.s8
  },
  feedSection: {
    paddingHorizontal: spacing.s20,
    marginBottom: spacing.s24
  },
  urgentTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s8
  }
});
