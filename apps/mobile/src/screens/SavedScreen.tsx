import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View
} from 'react-native';
import { AlertCircle, Bookmark, CheckCircle2, Clock, X } from 'lucide-react-native';
import { DiscoveryPostDto } from '@nxtopp/shared';
import { MobileApi } from '../services/api';
import { DiscoveryCard } from '../components/DiscoveryCard';
import {
  AppBadge,
  AppCard,
  AppEmptyState,
  AppSkeleton,
  AppText
} from '../components/ui';
import { colors, radius, spacing } from '../theme';
import { StudentNavigation } from '../navigation/types';
import { SavedEvents } from '../services/savedEvents';
import { formatUrgencyLabel, getClosingSoonOpportunities } from '../services/personalization';

interface SavedScreenProps {
  navigation: StudentNavigation;
}

type SavedFilter = 'all' | 'closing_soon';

export const SavedScreen: React.FC<SavedScreenProps> = ({ navigation }) => {
  const [savedPosts, setSavedPosts] = useState<DiscoveryPostDto[]>([]);
  const [filter, setFilter] = useState<SavedFilter>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [pendingUnsaveIds, setPendingUnsaveIds] = useState<Set<string>>(new Set());

  const fetchSaved = useCallback(async (isRefresh: boolean = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
      setError(null);
    }

    try {
      const res = await MobileApi.getSavedPosts();
      if (res.success && Array.isArray(res.data)) {
        setSavedPosts(
          res.data
            .map((item: { post?: DiscoveryPostDto }) => item.post)
            .filter((p): p is DiscoveryPostDto => Boolean(p))
        );
        setError(null);
      } else {
        const errorMsg = res.error?.message || 'Could not load your bookmarked opportunities.';
        if (isRefresh) {
          setFeedback({ type: 'error', message: errorMsg });
        } else {
          setError(errorMsg);
        }
      }
    } catch {
      const networkMsg =
        'Network connection error. Check your internet connection and try again.';
      if (isRefresh) {
        setFeedback({ type: 'error', message: networkMsg });
      } else {
        setError(networkMsg);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchSaved();
  }, [fetchSaved]);

  // Subscribe to cross-screen saved events (e.g., Detail or Explore saving/unsaving)
  useEffect(() => {
    const unsubscribe = SavedEvents.subscribe((postId, isSaved) => {
      if (!isSaved) {
        setSavedPosts((prev) => prev.filter((p) => p.id !== postId));
      } else {
        MobileApi.getSavedPosts()
          .then((res) => {
            if (res.success && Array.isArray(res.data)) {
              setSavedPosts(
                res.data
                  .map((item: { post?: DiscoveryPostDto }) => item.post)
                  .filter((p): p is DiscoveryPostDto => Boolean(p))
              );
            }
          })
          .catch(() => undefined);
      }
    });
    return unsubscribe;
  }, []);

  const handleRefresh = () => {
    if (refreshing || loading) return;
    setFeedback(null);
    fetchSaved(true);
  };

  const handleUnsave = async (post: DiscoveryPostDto) => {
    if (pendingUnsaveIds.has(post.id)) return;

    setFeedback(null);
    setPendingUnsaveIds((prev) => new Set(prev).add(post.id));

    try {
      const res = await MobileApi.unsavePost(post.id);
      if (res.success) {
        setSavedPosts((prev) => prev.filter((p) => p.id !== post.id));
        setFeedback({
          type: 'success',
          message: `Removed "${post.title}" from saved.`
        });
      } else {
        setFeedback({
          type: 'error',
          message: res.error?.message || 'Failed to remove bookmark. Please try again.'
        });
      }
    } catch {
      setFeedback({
        type: 'error',
        message: 'Network error while removing bookmark. Please check your connection.'
      });
    } finally {
      setPendingUnsaveIds((prev) => {
        const next = new Set(prev);
        next.delete(post.id);
        return next;
      });
    }
  };

  const closingSoonPosts = useMemo(
    () => getClosingSoonOpportunities(savedPosts, new Date(), 30, savedPosts.length || 20),
    [savedPosts]
  );

  const displayedPosts = useMemo(() => {
    if (filter === 'closing_soon') return closingSoonPosts;
    return savedPosts;
  }, [filter, savedPosts, closingSoonPosts]);

  const renderSkeletons = () => (
    <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
      {[0, 1, 2].map((idx) => (
        <AppCard key={idx} variant="elevated" padding="md" shadow="xs" style={styles.skeletonCard}>
          <View style={styles.skeletonBadgeRow}>
            <AppSkeleton width={76} height={20} borderRadius={radius.xs} />
            <AppSkeleton width={60} height={20} borderRadius={radius.xs} />
          </View>
          <AppSkeleton width="84%" height={20} style={styles.skeletonLine} />
          <AppSkeleton width="46%" height={14} style={styles.skeletonLine} />
          <AppSkeleton width="100%" height={34} style={styles.skeletonLine} />
        </AppCard>
      ))}
    </ScrollView>
  );

  return (
    <View style={styles.container}>
      {/* Editorial Header */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={styles.headerTitleBlock}>
            <AppText variant="h1" color="textPrimary">
              Your saved opportunities
            </AppText>
            <AppText variant="bodySmall" color="textSecondary" style={styles.headerSubtitle}>
              Keep track of the opportunities worth pursuing.
            </AppText>
          </View>
          {!loading && !error && savedPosts.length > 0 ? (
            <AppBadge
              label={`${savedPosts.length} saved`}
              variant="secondary"
              size="md"
              style={styles.countBadge}
            />
          ) : null}
        </View>

        {/* Optional Deadline Organization (only when closing-soon items exist) */}
        {!loading && !error && savedPosts.length > 0 && closingSoonPosts.length > 0 ? (
          <View style={styles.filterRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`All saved (${savedPosts.length})`}
              accessibilityState={{ selected: filter === 'all' }}
              style={({ pressed }) => [
                styles.filterChip,
                filter === 'all' && styles.filterChipActive,
                pressed && styles.pressed
              ]}
              onPress={() => setFilter('all')}
            >
              <AppText
                variant="label"
                color={filter === 'all' ? 'onPrimary' : 'textPrimary'}
              >
                All saved ({savedPosts.length})
              </AppText>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Closing soon (${closingSoonPosts.length})`}
              accessibilityState={{ selected: filter === 'closing_soon' }}
              style={({ pressed }) => [
                styles.filterChip,
                filter === 'closing_soon' && styles.filterChipActive,
                pressed && styles.pressed
              ]}
              onPress={() => setFilter('closing_soon')}
            >
              <Clock
                size={14}
                color={filter === 'closing_soon' ? colors.onPrimary : colors.warning}
                strokeWidth={2}
              />
              <AppText
                variant="label"
                color={filter === 'closing_soon' ? 'onPrimary' : 'textPrimary'}
              >
                Closing soon ({closingSoonPosts.length})
              </AppText>
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* Inline Feedback Banner */}
      {feedback ? (
        <View
          accessibilityRole="alert"
          style={[
            styles.feedbackBanner,
            feedback.type === 'success' ? styles.feedbackSuccess : styles.feedbackError
          ]}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 size={16} color={colors.success} strokeWidth={2} />
          ) : (
            <AlertCircle size={16} color={colors.danger} strokeWidth={2} />
          )}
          <AppText
            variant="bodySmall"
            color={feedback.type === 'success' ? 'success' : 'danger'}
            style={styles.feedbackText}
          >
            {feedback.message}
          </AppText>
          <Pressable
            onPress={() => setFeedback(null)}
            hitSlop={spacing.s8}
            accessibilityRole="button"
            accessibilityLabel="Dismiss message"
          >
            <X
              size={16}
              color={feedback.type === 'success' ? colors.success : colors.danger}
              strokeWidth={2}
            />
          </Pressable>
        </View>
      ) : null}

      {/* Main Content */}
      {loading ? (
        renderSkeletons()
      ) : error ? (
        <View style={styles.stateContainer}>
          <AppCard variant="outlined" padding="lg">
            <AppEmptyState
              icon={<AlertCircle size={26} color={colors.danger} strokeWidth={1.8} />}
              title="Unable to Load Bookmarks"
              description={error}
              actionLabel="Retry Connection"
              onAction={() => fetchSaved()}
            />
          </AppCard>
        </View>
      ) : (
        <FlatList
          data={displayedPosts}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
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
          renderItem={({ item }) => {
            const isUnsaving = pendingUnsaveIds.has(item.id);
            const urgency = item.deadline ? formatUrgencyLabel(item.deadline) : undefined;

            return (
              <View style={styles.cardWrapper}>
                <DiscoveryCard
                  post={item}
                  isSaved={true}
                  urgencyLabel={urgency}
                  onPress={() => navigation.navigate('DiscoveryDetail', { id: item.id })}
                  onSave={() => handleUnsave(item)}
                />
                {isUnsaving ? (
                  <View style={styles.unsavingOverlay} pointerEvents="auto">
                    <ActivityIndicator size="small" color={colors.primary} />
                    <AppText variant="label" color="textPrimary">
                      Removing…
                    </AppText>
                  </View>
                ) : null}
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.stateContainer}>
              <AppCard variant="elevated" padding="lg" shadow="sm">
                <AppEmptyState
                  icon={<Bookmark size={26} color={colors.primary} strokeWidth={1.8} />}
                  title="Your next opportunity starts here."
                  description="Save opportunities that interest you and come back whenever you're ready."
                  actionLabel="Explore opportunities"
                  onAction={() => navigation.navigate('Explore')}
                />
              </AppCard>
            </View>
          }
        />
      )}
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
    paddingHorizontal: spacing.s20,
    backgroundColor: colors.background
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.s12
  },
  headerTitleBlock: {
    flex: 1
  },
  headerSubtitle: {
    marginTop: 4
  },
  countBadge: {
    marginTop: spacing.s4
  },
  filterRow: {
    flexDirection: 'row',
    gap: spacing.s8,
    marginTop: spacing.s12
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: spacing.s16,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }]
  },
  feedbackBanner: {
    marginHorizontal: spacing.s20,
    marginBottom: spacing.s12,
    borderRadius: radius.md,
    paddingHorizontal: spacing.s16,
    paddingVertical: spacing.s12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s8
  },
  feedbackSuccess: {
    backgroundColor: colors.successSurface
  },
  feedbackError: {
    backgroundColor: colors.dangerSurface
  },
  feedbackText: {
    flex: 1
  },
  listContent: {
    paddingHorizontal: spacing.s20,
    paddingTop: spacing.s8,
    paddingBottom: spacing.s24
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
    paddingTop: spacing.s16
  },
  cardWrapper: {
    position: 'relative'
  },
  unsavingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: spacing.s12,
    backgroundColor: 'rgba(247, 245, 239, 0.85)',
    borderRadius: radius.lg,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.s8,
    zIndex: 10
  }
});
