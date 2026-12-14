import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  SafeAreaView,
  SectionList,
  StyleSheet,
  View
} from 'react-native';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Edit3,
  LucideIcon,
  Megaphone,
  ShieldCheck,
  Trash2,
  X,
  XCircle
} from 'lucide-react-native';
import { format, isThisWeek, isToday, isYesterday } from 'date-fns';
import { NotificationDto } from '@nxtopp/shared';
import { MobileApi } from '../services/api';
import { StudentNavigation } from '../navigation/types';
import {
  AppBadge,
  AppButton,
  AppCard,
  AppEmptyState,
  AppIconButton,
  AppSkeleton,
  AppText
} from '../components/ui';
import { colors, radius, sizes, spacing } from '../theme';

interface NotificationsScreenProps {
  navigation: StudentNavigation;
}

type FilterMode = 'all' | 'unread';

interface NotificationSection {
  key: string;
  title: string | null;
  data: NotificationDto[];
}

interface TypeVisualMeta {
  Icon: LucideIcon;
  iconColor: string;
  bgColor: string;
}

const PAGE_LIMIT = 30;

function getTypeVisualMeta(type: string): TypeVisualMeta {
  switch (type) {
    case 'POST_APPROVED':
    case 'SUBMISSION_APPROVED':
    case 'UPDATE_APPROVED':
    case 'UPDATE_SUGGESTION_APPROVED':
      return {
        Icon: CheckCircle2,
        iconColor: colors.success,
        bgColor: colors.successSurface
      };
    case 'POST_REJECTED':
    case 'SUBMISSION_REJECTED':
    case 'UPDATE_REJECTED':
    case 'UPDATE_SUGGESTION_REJECTED':
      return {
        Icon: XCircle,
        iconColor: colors.danger,
        bgColor: colors.dangerSurface
      };
    case 'POST_CHANGES_REQUESTED':
    case 'CHANGES_REQUESTED':
    case 'SUBMISSION_CHANGES_REQUESTED':
      return {
        Icon: Edit3,
        iconColor: colors.warning,
        bgColor: colors.warningSurface
      };
    case 'DEADLINE_APPROACHING':
      return {
        Icon: Clock,
        iconColor: colors.warning,
        bgColor: colors.warningSurface
      };
    case 'AMBASSADOR_APPLICATION_APPROVED':
      return {
        Icon: ShieldCheck,
        iconColor: colors.primary,
        bgColor: colors.secondary
      };
    case 'SYSTEM_ANNOUNCEMENT':
    case 'SYSTEM':
      return {
        Icon: Megaphone,
        iconColor: colors.info,
        bgColor: colors.infoSurface
      };
    default:
      return {
        Icon: Bell,
        iconColor: colors.textSecondary,
        bgColor: colors.surfaceAlt
      };
  }
}

function parseValidDate(value?: string | null): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatTimestamp(value?: string | null): string | null {
  const date = parseValidDate(value);
  if (!date) return null;
  if (isToday(date)) {
    return `Today, ${format(date, 'h:mm a')}`;
  }
  if (isYesterday(date)) {
    return `Yesterday, ${format(date, 'h:mm a')}`;
  }
  return format(date, 'dd MMM, h:mm a');
}

function resolveNotificationTarget(
  link?: string | null
):
  | { screen: 'DiscoveryDetail'; params: { id: string } }
  | { screen: 'Contributions' }
  | { screen: 'Explore' }
  | null {
  if (!link) return null;
  const trimmed = link.trim();
  const discoveryMatch = trimmed.match(/\/(?:discoveries|posts)\/([a-zA-Z0-9-]+)/);
  if (discoveryMatch && discoveryMatch[1]) {
    return { screen: 'DiscoveryDetail', params: { id: discoveryMatch[1] } };
  }
  if (trimmed.includes('/contributions')) {
    return { screen: 'Contributions' };
  }
  if (trimmed.includes('/explore')) {
    return { screen: 'Explore' };
  }
  return null;
}

function groupNotificationsByDate(items: NotificationDto[]): NotificationSection[] {
  const buckets: Record<'today' | 'yesterday' | 'week' | 'earlier' | 'undated', NotificationDto[]> = {
    today: [],
    yesterday: [],
    week: [],
    earlier: [],
    undated: []
  };

  for (const item of items) {
    const date = parseValidDate(item.createdAt);
    if (!date) {
      buckets.undated.push(item);
    } else if (isToday(date)) {
      buckets.today.push(item);
    } else if (isYesterday(date)) {
      buckets.yesterday.push(item);
    } else if (isThisWeek(date)) {
      buckets.week.push(item);
    } else {
      buckets.earlier.push(item);
    }
  }

  const sections: NotificationSection[] = [];
  if (buckets.today.length > 0) sections.push({ key: 'today', title: 'Today', data: buckets.today });
  if (buckets.yesterday.length > 0) sections.push({ key: 'yesterday', title: 'Yesterday', data: buckets.yesterday });
  if (buckets.week.length > 0) sections.push({ key: 'week', title: 'Earlier this week', data: buckets.week });
  if (buckets.earlier.length > 0) sections.push({ key: 'earlier', title: 'Earlier', data: buckets.earlier });
  if (buckets.undated.length > 0) sections.push({ key: 'undated', title: null, data: buckets.undated });

  return sections;
}

export const NotificationsScreen: React.FC<NotificationsScreenProps> = ({ navigation }) => {
  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filter, setFilter] = useState<FilterMode>('all');
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [serverUnreadCount, setServerUnreadCount] = useState<number | null>(null);
  const [pendingIds, setPendingIds] = useState<Record<string, boolean>>({});
  const pendingRef = useRef<Record<string, boolean>>({});

  const localUnreadCount = useMemo(
    () => notifications.filter((n) => !n.readAt).length,
    [notifications]
  );
  const unreadCount = serverUnreadCount ?? localUnreadCount;

  const fetchNotifications = useCallback(async (targetPage: number = 1, isRefresh: boolean = false) => {
    try {
      if (targetPage === 1) {
        setError(null);
      }
      const res = await MobileApi.getNotifications({ page: targetPage, limit: PAGE_LIMIT });
      if (res.success && res.data) {
        const incoming = res.data;
        setNotifications((prev) => {
          if (targetPage === 1 || isRefresh) return incoming;
          const seen = new Set(prev.map((item) => item.id));
          return [...prev, ...incoming.filter((item) => !seen.has(item.id))];
        });
        setPage(res.meta?.page ?? targetPage);
        setTotalPages(res.meta?.totalPages ?? 1);
        if (typeof res.meta?.unreadCount === 'number') {
          setServerUnreadCount(res.meta.unreadCount);
        }
      } else if (targetPage === 1) {
        setError(res.error?.message || 'Failed to load notifications.');
      } else {
        setActionError(res.error?.message || 'Could not load more notifications.');
      }
    } catch {
      if (targetPage === 1) {
        setError('Network connection error. Please try again.');
      } else {
        setActionError('Network error while loading more notifications.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications(1);
  }, [fetchNotifications]);

  const handleRefresh = () => {
    setRefreshing(true);
    setActionError(null);
    fetchNotifications(1, true);
  };

  const handleLoadMore = () => {
    if (loading || refreshing || loadingMore || page >= totalPages) return;
    setLoadingMore(true);
    fetchNotifications(page + 1);
  };

  const setItemPending = (id: string, active: boolean) => {
    if (active) {
      pendingRef.current[id] = true;
    } else {
      delete pendingRef.current[id];
    }
    setPendingIds((prev) => {
      const next = { ...prev };
      if (active) {
        next[id] = true;
      } else {
        delete next[id];
      }
      return next;
    });
  };

  const handleMarkAsRead = async (id: string) => {
    if (pendingRef.current[id]) return;
    const target = notifications.find((n) => n.id === id);
    if (!target || target.readAt) return;

    const optimisticReadAt = new Date().toISOString();
    setActionError(null);
    setItemPending(id, true);
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, readAt: optimisticReadAt } : n))
    );

    try {
      const res = await MobileApi.markNotificationRead(id);
      if (res.success) {
        if (typeof res.data?.unreadCount === 'number') {
          setServerUnreadCount(res.data.unreadCount);
        } else {
          setServerUnreadCount((prev) => (prev === null ? null : Math.max(0, prev - 1)));
        }
      } else {
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, readAt: target.readAt ?? null } : n))
        );
        setActionError(res.error?.message || 'Could not mark notification as read.');
      }
    } catch {
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, readAt: target.readAt ?? null } : n))
      );
      setActionError('Network error while marking notification as read.');
    } finally {
      setItemPending(id, false);
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || markingAll) return;

    const previousSnapshot = notifications;
    const optimisticReadAt = new Date().toISOString();
    setActionError(null);
    setMarkingAll(true);
    setNotifications((prev) =>
      prev.map((n) => (n.readAt ? n : { ...n, readAt: optimisticReadAt }))
    );

    try {
      const res = await MobileApi.markAllNotificationsRead();
      if (res.success) {
        setServerUnreadCount(
          typeof res.data?.unreadCount === 'number' ? res.data.unreadCount : 0
        );
      } else {
        setNotifications(previousSnapshot);
        setActionError(res.error?.message || 'Could not mark all notifications as read.');
      }
    } catch {
      setNotifications(previousSnapshot);
      setActionError('Network error while marking all notifications as read.');
    } finally {
      setMarkingAll(false);
    }
  };

  const handleDeleteNotification = async (id: string) => {
    if (pendingRef.current[id]) return;
    const previousSnapshot = notifications;
    setActionError(null);
    setItemPending(id, true);
    setNotifications((prev) => prev.filter((n) => n.id !== id));

    try {
      const res = await MobileApi.deleteNotification(id);
      if (res.success) {
        if (typeof res.data?.unreadCount === 'number') {
          setServerUnreadCount(res.data.unreadCount);
        }
      } else {
        setNotifications(previousSnapshot);
        setActionError(res.error?.message || 'Could not delete notification.');
      }
    } catch {
      setNotifications(previousSnapshot);
      setActionError('Network error while deleting notification.');
    } finally {
      setItemPending(id, false);
    }
  };

  const handleNotificationPress = async (item: NotificationDto) => {
    if (!item.readAt) {
      await handleMarkAsRead(item.id);
    }

    const destination = resolveNotificationTarget(item.link);
    if (!destination) return;

    if (destination.screen === 'DiscoveryDetail') {
      navigation.navigate('DiscoveryDetail', destination.params);
      return;
    }
    if (destination.screen === 'Contributions') {
      navigation.navigate('Contributions');
      return;
    }
    navigation.navigate('Explore');
  };

  const filteredNotifications = useMemo(
    () => (filter === 'unread' ? notifications.filter((n) => !n.readAt) : notifications),
    [filter, notifications]
  );

  const sections = useMemo(
    () => groupNotificationsByDate(filteredNotifications),
    [filteredNotifications]
  );

  const renderItem = ({ item }: { item: NotificationDto }) => {
    const isUnread = !item.readAt;
    const isPending = Boolean(pendingIds[item.id]);
    const { Icon, iconColor, bgColor } = getTypeVisualMeta(item.type);
    const formattedDate = formatTimestamp(item.createdAt);
    const destination = resolveNotificationTarget(item.link);

    return (
      <AppCard
        variant={isUnread ? 'elevated' : 'outlined'}
        padding="md"
        style={[styles.card, isUnread ? styles.cardUnread : styles.cardRead]}
      >
        <View style={styles.cardRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${isUnread ? 'Unread notification: ' : ''}${item.title}. ${item.message}${formattedDate ? `. ${formattedDate}` : ''}`}
            accessibilityHint={destination ? 'Opens related screen' : isUnread ? 'Marks notification as read' : undefined}
            onPress={() => handleNotificationPress(item)}
            style={({ pressed }) => [
              styles.cardMainTap,
              pressed && styles.cardMainTapPressed
            ]}
          >
            <View style={[styles.typeIconBox, { backgroundColor: bgColor }]}>
              <Icon size={18} color={iconColor} strokeWidth={2.1} />
            </View>

            <View style={styles.cardContent}>
              <View style={styles.titleLine}>
                {isUnread ? <View style={styles.unreadDot} /> : null}
                <AppText
                  variant={isUnread ? 'label' : 'body'}
                  color="textPrimary"
                  style={styles.cardTitle}
                >
                  {item.title}
                </AppText>
              </View>

              <AppText variant="bodySmall" color="textSecondary" style={styles.cardMessage}>
                {item.message}
              </AppText>

              <View style={styles.metaRow}>
                {formattedDate ? (
                  <AppText variant="caption" color="textMuted">
                    {formattedDate}
                  </AppText>
                ) : null}
                {isUnread ? (
                  <AppBadge label="Unread" variant="accent" size="sm" />
                ) : null}
                {destination ? (
                  <View style={styles.viewDetailLink}>
                    <AppText variant="caption" color="primary" style={styles.viewDetailText}>
                      View details
                    </AppText>
                    <ArrowRight size={12} color={colors.primary} strokeWidth={2.2} />
                  </View>
                ) : null}
              </View>
            </View>
          </Pressable>

          {/* Sibling action column (no nested touchables) */}
          <View style={styles.cardActionsCol}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Delete notification ${item.title}`}
              disabled={isPending}
              onPress={() => handleDeleteNotification(item.id)}
              style={({ pressed }) => [
                styles.iconActionBtn,
                pressed && styles.iconActionBtnPressed
              ]}
            >
              <Trash2 size={16} color={colors.textMuted} strokeWidth={2} />
            </Pressable>

            {isUnread ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Mark ${item.title} as read`}
                disabled={isPending}
                onPress={() => handleMarkAsRead(item.id)}
                style={({ pressed }) => [
                  styles.iconActionBtn,
                  pressed && styles.iconActionBtnPressed
                ]}
              >
                <Check size={16} color={colors.primary} strokeWidth={2.3} />
              </Pressable>
            ) : null}
          </View>
        </View>
      </AppCard>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Editorial Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <AppIconButton
            icon={<ArrowLeft size={20} color={colors.textPrimary} strokeWidth={2.2} />}
            onPress={() => navigation.goBack()}
            variant="surface"
            accessibilityLabel="Go back"
          />
          <View style={styles.headerTitleCol}>
            <View style={styles.titleBadgeRow}>
              <AppText variant="h2" color="textPrimary">
                Notifications
              </AppText>
              {unreadCount > 0 ? (
                <AppBadge label={String(unreadCount)} variant="accent" size="sm" />
              ) : null}
            </View>
            <AppText variant="bodySmall" color="textSecondary">
              Updates on your submissions and saved opportunities
            </AppText>
          </View>
        </View>

        {unreadCount > 0 ? (
          <AppButton
            label="Mark all read"
            variant="outline"
            size="sm"
            loading={markingAll}
            disabled={markingAll}
            onPress={handleMarkAllRead}
            leftIcon={
              !markingAll ? <CheckCheck size={15} color={colors.primary} strokeWidth={2.2} /> : undefined
            }
            accessibilityLabel="Mark all notifications as read"
          />
        ) : null}
      </View>

      {/* Filter Chips */}
      <View style={styles.filterRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: filter === 'all' }}
          accessibilityLabel={`Show all notifications, ${notifications.length}`}
          onPress={() => setFilter('all')}
          style={({ pressed }) => [
            styles.filterChip,
            filter === 'all' && styles.filterChipActive,
            pressed && filter !== 'all' && styles.filterChipPressed
          ]}
        >
          <AppText
            variant="label"
            color={filter === 'all' ? 'onPrimary' : 'textSecondary'}
          >
            {`All (${notifications.length})`}
          </AppText>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: filter === 'unread' }}
          accessibilityLabel={`Show unread notifications, ${unreadCount}`}
          onPress={() => setFilter('unread')}
          style={({ pressed }) => [
            styles.filterChip,
            filter === 'unread' && styles.filterChipActive,
            pressed && filter !== 'unread' && styles.filterChipPressed
          ]}
        >
          <AppText
            variant="label"
            color={filter === 'unread' ? 'onPrimary' : 'textSecondary'}
          >
            {`Unread (${unreadCount})`}
          </AppText>
        </Pressable>
      </View>

      {/* Action Failure Banner */}
      {actionError ? (
        <View style={styles.actionErrorWrap} accessibilityRole="alert">
          <AppCard variant="outlined" padding="sm" style={styles.actionErrorCard}>
            <View style={styles.actionErrorRow}>
              <AlertCircle size={16} color={colors.danger} strokeWidth={2} />
              <AppText variant="bodySmall" color="danger" style={styles.actionErrorText}>
                {actionError}
              </AppText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Dismiss notification error"
                onPress={() => setActionError(null)}
                style={styles.dismissErrorBtn}
              >
                <X size={15} color={colors.danger} strokeWidth={2.2} />
              </Pressable>
            </View>
          </AppCard>
        </View>
      ) : null}

      {/* Content */}
      {loading ? (
        <View style={styles.skeletonList}>
          {[0, 1, 2, 3].map((idx) => (
            <AppCard key={idx} variant="outlined" padding="md" style={styles.skeletonCard}>
              <View style={styles.skeletonRow}>
                <AppSkeleton width={38} height={38} borderRadius={radius.md} />
                <View style={styles.skeletonCopy}>
                  <AppSkeleton width="68%" height={16} />
                  <AppSkeleton width="92%" height={14} style={styles.skeletonLine} />
                  <AppSkeleton width="40%" height={12} style={styles.skeletonLine} />
                </View>
              </View>
            </AppCard>
          ))}
        </View>
      ) : error ? (
        <View style={styles.centerState}>
          <AppEmptyState
            icon={<AlertCircle size={28} color={colors.danger} strokeWidth={2} />}
            title="Could not load notifications"
            description={error}
            actionLabel="Try Again"
            onAction={() => {
              setLoading(true);
              fetchNotifications(1);
            }}
          />
        </View>
      ) : filteredNotifications.length === 0 ? (
        <View style={styles.centerState}>
          <AppEmptyState
            icon={
              filter === 'unread' ? (
                <CheckCheck size={28} color={colors.primary} strokeWidth={2} />
              ) : (
                <Bell size={28} color={colors.primary} strokeWidth={2} />
              )
            }
            title={filter === 'unread' ? 'All caught up' : 'No notifications yet'}
            description={
              filter === 'unread'
                ? 'You have no unread notifications right now.'
                : 'Updates on your submissions, review feedback, and announcements will appear here.'
            }
            actionLabel={filter === 'unread' ? 'Show All Notifications' : undefined}
            onAction={filter === 'unread' ? () => setFilter('all') : undefined}
          />
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          renderSectionHeader={({ section }) =>
            section.title ? (
              <View style={styles.sectionHeader}>
                <AppText variant="label" color="textSecondary">
                  {section.title}
                </AppText>
              </View>
            ) : null
          }
          stickySectionHeadersEnabled={false}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.35}
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.footerLoader}>
                <ActivityIndicator size="small" color={colors.primary} />
                <AppText variant="caption" color="textMuted">
                  Loading earlier notifications...
                </AppText>
              </View>
            ) : null
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={[colors.primary, colors.accent]}
              tintColor={colors.primary}
            />
          }
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background
  },
  header: {
    paddingHorizontal: spacing.s20,
    paddingTop: spacing.s16,
    paddingBottom: spacing.s12,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.s12
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.s12
  },
  headerTitleCol: {
    flex: 1
  },
  titleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s8
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.s20,
    paddingBottom: spacing.s12,
    gap: spacing.s8
  },
  filterChip: {
    minHeight: sizes.minTouchTarget,
    paddingHorizontal: spacing.s16,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center'
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  filterChipPressed: {
    backgroundColor: colors.surfaceAlt
  },
  actionErrorWrap: {
    paddingHorizontal: spacing.s20,
    paddingBottom: spacing.s12
  },
  actionErrorCard: {
    backgroundColor: colors.dangerSurface,
    borderColor: colors.danger
  },
  actionErrorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s8
  },
  actionErrorText: {
    flex: 1
  },
  dismissErrorBtn: {
    minWidth: sizes.minTouchTarget,
    minHeight: sizes.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center'
  },
  skeletonList: {
    paddingHorizontal: spacing.s20,
    gap: spacing.s12
  },
  skeletonCard: {
    backgroundColor: colors.surface
  },
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.s12
  },
  skeletonCopy: {
    flex: 1
  },
  skeletonLine: {
    marginTop: spacing.s8
  },
  centerState: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.s24
  },
  listContent: {
    paddingHorizontal: spacing.s20,
    paddingBottom: spacing.s40
  },
  sectionHeader: {
    paddingTop: spacing.s12,
    paddingBottom: spacing.s8
  },
  card: {
    marginBottom: spacing.s12
  },
  cardUnread: {
    backgroundColor: colors.surface,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary
  },
  cardRead: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.border
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.s8
  },
  cardMainTap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.s12,
    borderRadius: radius.sm
  },
  cardMainTapPressed: {
    opacity: 0.78
  },
  typeIconBox: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center'
  },
  cardContent: {
    flex: 1
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s8
  },
  unreadDot: {
    width: 7,
    height: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.accent
  },
  cardTitle: {
    flex: 1
  },
  cardMessage: {
    marginTop: spacing.s4
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.s8,
    marginTop: spacing.s8
  },
  viewDetailLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s4
  },
  viewDetailText: {
    fontWeight: '600'
  },
  cardActionsCol: {
    alignItems: 'center',
    justifyContent: 'flex-start'
  },
  iconActionBtn: {
    minWidth: sizes.minTouchTarget,
    minHeight: sizes.minTouchTarget,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center'
  },
  iconActionBtnPressed: {
    backgroundColor: colors.surfaceMuted
  },
  footerLoader: {
    paddingVertical: spacing.s16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s8
  }
});
