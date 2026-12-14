import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  BackHandler,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  TextInput,
  View
} from 'react-native';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  FilePlus2,
  Filter,
  MessageSquare,
  Send,
  X,
  XCircle
} from 'lucide-react-native';
import { DiscoveryPostDto, PostStatus } from '@nxtopp/shared';
import { format } from 'date-fns';
import { MobileApi } from '../services/api';
import {
  AppBadge,
  AppButton,
  AppCard,
  AppDivider,
  AppEmptyState,
  AppIconButton,
  AppSkeleton,
  AppText
} from '../components/ui';
import type { AppBadgeVariant } from '../components/ui/AppBadge';
import { colors, radius, sizes, spacing, typography } from '../theme';
import { StudentNavigation } from '../navigation/types';
import { getLatestReviewFeedback, validateResubmitForm } from '../services/contributions';

interface ContributionsScreenProps {
  navigation: StudentNavigation;
}

type StatusFilter = 'ALL' | 'PENDING_REVIEW' | 'APPROVED' | 'CHANGES_REQUESTED' | 'REJECTED';

function getSemanticStatusMeta(status: PostStatus | string): {
  label: string;
  variant: AppBadgeVariant;
  icon: React.ReactNode;
} {
  switch (status) {
    case 'APPROVED':
      return {
        label: 'Approved',
        variant: 'success',
        icon: <CheckCircle2 size={11} color={colors.success} strokeWidth={2.2} />
      };
    case 'PENDING_REVIEW':
      return {
        label: 'Pending Review',
        variant: 'warning',
        icon: <Clock size={11} color={colors.warning} strokeWidth={2.2} />
      };
    case 'CHANGES_REQUESTED':
      return {
        label: 'Changes Requested',
        variant: 'warning',
        icon: <Edit3 size={11} color={colors.warning} strokeWidth={2.2} />
      };
    case 'REJECTED':
      return {
        label: 'Rejected',
        variant: 'danger',
        icon: <XCircle size={11} color={colors.danger} strokeWidth={2.2} />
      };
    default:
      return {
        label: String(status).replace(/_/g, ' '),
        variant: 'neutral',
        icon: null
      };
  }
}

export const ContributionsScreen: React.FC<ContributionsScreenProps> = ({ navigation }) => {
  const [submissions, setSubmissions] = useState<DiscoveryPostDto[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Edit / Resubmit State
  const [editingPost, setEditingPost] = useState<DiscoveryPostDto | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editOrganizer, setEditOrganizer] = useState('');
  const [editSourceUrl, setEditSourceUrl] = useState('');
  const [editDeadline, setEditDeadline] = useState('');
  const [editEligibility, setEditEligibility] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});
  const [resubmitting, setResubmitting] = useState(false);

  const fetchSubmissions = useCallback(async (isRefresh: boolean = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
      setError(null);
    }

    try {
      const res = await MobileApi.getMySubmissions();
      if (res.success && Array.isArray(res.data)) {
        setSubmissions(res.data);
        setError(null);
      } else {
        const msg = res.error?.message || 'Unable to load your submissions.';
        if (!isRefresh) setError(msg);
      }
    } catch {
      const networkMsg = 'Network error. Please check your connection and try again.';
      if (!isRefresh) setError(networkMsg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchSubmissions();
  }, [fetchSubmissions]);

  useEffect(() => {
    if (!editingPost) return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setEditingPost(null);
      return true;
    });
    return () => subscription.remove();
  }, [editingPost]);

  const handleRefresh = () => {
    if (refreshing || loading) return;
    fetchSubmissions(true);
  };

  const handleOpenEdit = (item: DiscoveryPostDto) => {
    setEditingPost(item);
    setEditTitle(item.title || '');
    setEditOrganizer(item.organizer || '');
    setEditSourceUrl(item.sourceUrl || '');
    setEditDesc(item.description || '');
    setEditEligibility(item.eligibility || '');
    setEditLocation(item.location || '');
    if (item.deadline) {
      try {
        setEditDeadline(format(new Date(item.deadline), 'yyyy-MM-dd'));
      } catch {
        setEditDeadline(item.deadline.substring(0, 10));
      }
    } else {
      setEditDeadline('');
    }
    setEditErrors({});
  };

  const clearEditError = (field: string) => {
    if (editErrors[field]) {
      setEditErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleResubmit = async () => {
    if (!editingPost || resubmitting) return;

    const { isValid, errors, payload } = validateResubmitForm(
      {
        title: editTitle,
        organizer: editOrganizer,
        sourceUrl: editSourceUrl,
        location: editLocation,
        deadline: editDeadline,
        eligibility: editEligibility,
        description: editDesc
      },
      editingPost.mode
    );

    if (!isValid) {
      setEditErrors(errors);
      const firstError = Object.values(errors)[0];
      Alert.alert('Please Check Your Input', firstError);
      return;
    }

    setResubmitting(true);
    try {
      const res = await MobileApi.updatePost(editingPost.id, payload);
      if (res.success) {
        Alert.alert(
          'Resubmitted',
          'Your revised discovery has been sent back to the Ambassador Review queue.'
        );
        setEditingPost(null);
        fetchSubmissions();
      } else {
        Alert.alert('Resubmission Error', res.error?.message || 'Failed to resubmit changes.');
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Network error occurred during resubmission.';
      Alert.alert('Error', msg);
    } finally {
      setResubmitting(false);
    }
  };

  const counts = useMemo(() => {
    const approved = submissions.filter((s) => s.status === PostStatus.APPROVED).length;
    const pending = submissions.filter((s) => s.status === PostStatus.PENDING_REVIEW).length;
    const changes = submissions.filter((s) => s.status === PostStatus.CHANGES_REQUESTED).length;
    const rejected = submissions.filter((s) => s.status === PostStatus.REJECTED).length;
    return {
      total: submissions.length,
      approved,
      pending,
      changes,
      rejected
    };
  }, [submissions]);

  const filteredSubmissions = useMemo(() => {
    if (statusFilter === 'ALL') return submissions;
    return submissions.filter((s) => s.status === statusFilter);
  }, [submissions, statusFilter]);

  const editingFeedback = editingPost ? getLatestReviewFeedback(editingPost) : null;

  const filterOptions: Array<{ key: StatusFilter; label: string; count: number }> = [
    { key: 'ALL', label: 'All', count: counts.total },
    { key: 'PENDING_REVIEW', label: 'Pending', count: counts.pending },
    { key: 'APPROVED', label: 'Approved', count: counts.approved },
    { key: 'CHANGES_REQUESTED', label: 'Changes', count: counts.changes },
    { key: 'REJECTED', label: 'Rejected', count: counts.rejected }
  ];

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />

      {/* Top Navigation & Editorial Header */}
      <View style={styles.header}>
        <View style={styles.topNavRow}>
          <AppIconButton
            icon={<ArrowLeft size={20} color={colors.textPrimary} strokeWidth={2} />}
            onPress={() => navigation.goBack()}
            accessibilityLabel="Back to previous screen"
            variant="surface"
          />
          {!loading && !error && counts.total > 0 ? (
            <AppBadge label={`${counts.total} total`} variant="secondary" size="md" />
          ) : null}
        </View>

        <AppText variant="h1" color="textPrimary">
          My Contributions
        </AppText>
        <AppText variant="bodySmall" color="textSecondary" style={styles.headerSubtitle}>
          Track review progress and verification status of opportunities you submitted.
        </AppText>

        {/* Compact Summary Strip (only when reliable full list exists) */}
        {!loading && !error && counts.total > 0 ? (
          <AppCard variant="elevated" padding="sm" shadow="xs" style={styles.summaryCard}>
            <View style={styles.summaryRow}>
              <View style={styles.summaryItem}>
                <AppText variant="h3" color="textPrimary">
                  {counts.total}
                </AppText>
                <AppText variant="caption" color="textMuted">
                  Submitted
                </AppText>
              </View>
              <AppDivider orientation="vertical" />
              <View style={styles.summaryItem}>
                <AppText variant="h3" color="success">
                  {counts.approved}
                </AppText>
                <AppText variant="caption" color="textMuted">
                  Approved
                </AppText>
              </View>
              <AppDivider orientation="vertical" />
              <View style={styles.summaryItem}>
                <AppText variant="h3" color="warning">
                  {counts.pending}
                </AppText>
                <AppText variant="caption" color="textMuted">
                  Pending
                </AppText>
              </View>
              <AppDivider orientation="vertical" />
              <View style={styles.summaryItem}>
                <AppText variant="h3" color="accentDark">
                  {counts.changes}
                </AppText>
                <AppText variant="caption" color="textMuted">
                  Changes
                </AppText>
              </View>
            </View>
          </AppCard>
        ) : null}

        {/* Status Filter Chips */}
        {!loading && !error && counts.total > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterScroll}
          >
            {filterOptions.map((opt) => {
              const active = statusFilter === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  accessibilityRole="button"
                  accessibilityLabel={`Filter by ${opt.label} (${opt.count})`}
                  accessibilityState={{ selected: active }}
                  style={({ pressed }) => [
                    styles.filterChip,
                    active && styles.filterChipActive,
                    pressed && styles.pressed
                  ]}
                  onPress={() => setStatusFilter(opt.key)}
                >
                  <AppText
                    variant="label"
                    color={active ? 'onPrimary' : 'textPrimary'}
                  >
                    {opt.label} ({opt.count})
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}
      </View>

      {/* Main Content */}
      {loading ? (
        <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
          {[0, 1, 2].map((idx) => (
            <AppCard key={idx} variant="elevated" padding="md" shadow="xs" style={styles.card}>
              <View style={styles.skeletonBadgeRow}>
                <AppSkeleton width={80} height={20} borderRadius={radius.xs} />
                <AppSkeleton width={96} height={20} borderRadius={radius.xs} />
              </View>
              <AppSkeleton width="84%" height={20} style={styles.skeletonLine} />
              <AppSkeleton width="46%" height={14} style={styles.skeletonLine} />
              <AppSkeleton width="100%" height={32} />
            </AppCard>
          ))}
        </ScrollView>
      ) : error ? (
        <View style={styles.stateContainer}>
          <AppCard variant="outlined" padding="lg">
            <AppEmptyState
              icon={<AlertCircle size={26} color={colors.danger} strokeWidth={1.8} />}
              title="Unable to Load Contributions"
              description={error}
              actionLabel="Retry Connection"
              onAction={() => fetchSubmissions()}
            />
          </AppCard>
        </View>
      ) : (
        <FlatList
          data={filteredSubmissions}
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
            const feedback = getLatestReviewFeedback(item);
            const statusMeta = getSemanticStatusMeta(item.status);
            const showUpdated =
              item.updatedAt && item.createdAt && item.updatedAt !== item.createdAt;

            return (
              <AppCard variant="elevated" padding="md" shadow="sm" style={styles.card}>
                <View style={styles.cardHeader}>
                  <AppBadge
                    label={item.type.replace(/_/g, ' ')}
                    variant="info"
                    size="sm"
                  />
                  <AppBadge
                    label={statusMeta.label}
                    variant={statusMeta.variant}
                    size="sm"
                    icon={statusMeta.icon}
                  />
                </View>

                <AppText variant="cardTitle" color="textPrimary" numberOfLines={2} style={styles.postTitle}>
                  {item.title}
                </AppText>

                <AppText variant="label" color="primaryLight" numberOfLines={1} style={styles.organizerText}>
                  by {item.organizer}
                </AppText>

                <AppText variant="bodySmall" color="textSecondary" numberOfLines={2} style={styles.descText}>
                  {item.description}
                </AppText>

                {/* Reviewer Feedback Callout */}
                {feedback ? (
                  <View
                    style={[
                      styles.feedbackBox,
                      item.status === PostStatus.REJECTED
                        ? styles.feedbackBoxRejected
                        : styles.feedbackBoxChanges
                    ]}
                  >
                    <View style={styles.feedbackHeaderRow}>
                      <MessageSquare
                        size={14}
                        color={
                          item.status === PostStatus.REJECTED ? colors.danger : colors.warning
                        }
                        strokeWidth={2}
                      />
                      <AppText
                        variant="label"
                        color={item.status === PostStatus.REJECTED ? 'danger' : 'warning'}
                      >
                        Reviewer Feedback{feedback.reviewerName ? ` (${feedback.reviewerName})` : ''}
                      </AppText>
                    </View>
                    <AppText variant="bodySmall" color="textPrimary" style={styles.feedbackText}>
                      {feedback.comments}
                    </AppText>
                    {feedback.date ? (
                      <AppText variant="caption" color="textMuted" style={styles.feedbackDate}>
                        Reviewed {format(new Date(feedback.date), 'dd MMM yyyy')}
                      </AppText>
                    ) : null}
                  </View>
                ) : item.status === PostStatus.CHANGES_REQUESTED ||
                  item.status === PostStatus.REJECTED ? (
                  <View style={styles.feedbackNoticeBox}>
                    <AppText variant="caption" color="textSecondary">
                      {item.status === PostStatus.CHANGES_REQUESTED
                        ? 'The reviewer requested updates before this opportunity can be approved.'
                        : 'This opportunity was not approved by the verification team.'}
                    </AppText>
                  </View>
                ) : null}

                <AppDivider verticalSpacing={spacing.s8} />

                <View style={styles.cardFooter}>
                  <View style={styles.datesCol}>
                    <AppText variant="caption" color="textMuted">
                      Submitted {format(new Date(item.createdAt), 'dd MMM yyyy')}
                    </AppText>
                    {showUpdated ? (
                      <AppText variant="caption" color="textMuted">
                        Updated {format(new Date(item.updatedAt), 'dd MMM yyyy')}
                      </AppText>
                    ) : null}
                  </View>

                  {item.status === PostStatus.CHANGES_REQUESTED ? (
                    <AppButton
                      label="Edit & Resubmit"
                      onPress={() => handleOpenEdit(item)}
                      variant="accent"
                      size="sm"
                      leftIcon={<Edit3 size={14} color={colors.onAccent} strokeWidth={2.2} />}
                      accessibilityLabel="Edit and resubmit opportunity revision"
                    />
                  ) : item.status === PostStatus.APPROVED ? (
                    <AppButton
                      label="View Live"
                      onPress={() => navigation.navigate('DiscoveryDetail', { id: item.id })}
                      variant="outline"
                      size="sm"
                      rightIcon={<ExternalLink size={14} color={colors.primary} strokeWidth={2.2} />}
                      accessibilityLabel="View live opportunity in details"
                    />
                  ) : item.status === PostStatus.PENDING_REVIEW ? (
                    <View style={styles.inQueuePill}>
                      <Clock size={13} color={colors.warning} strokeWidth={2} />
                      <AppText variant="caption" color="warning" style={styles.inQueueText}>
                        In Queue
                      </AppText>
                    </View>
                  ) : null}
                </View>
              </AppCard>
            );
          }}
          ListEmptyComponent={
            <View style={styles.stateContainer}>
              <AppCard variant="elevated" padding="lg" shadow="sm">
                {counts.total === 0 ? (
                  <AppEmptyState
                    icon={<FilePlus2 size={26} color={colors.primary} strokeWidth={1.8} />}
                    title="No submissions yet"
                    description="You haven't submitted any opportunities yet. Share one with the student community via Contribute."
                    actionLabel="Submit an Opportunity"
                    onAction={() => navigation.navigate('Contribute')}
                  />
                ) : (
                  <AppEmptyState
                    icon={<Filter size={26} color={colors.primary} strokeWidth={1.8} />}
                    title="No matching contributions"
                    description="No submissions match the selected status filter."
                    actionLabel="Show All"
                    onAction={() => setStatusFilter('ALL')}
                  />
                )}
              </AppCard>
            </View>
          }
        />
      )}

      {/* Full Edit / Resubmit Modal */}
      {editingPost ? (
        <Modal
          visible
          animationType="slide"
          transparent={false}
          onRequestClose={() => setEditingPost(null)}
        >
          <SafeAreaView style={styles.modalSafeArea}>
            <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
            <KeyboardAvoidingView
              style={styles.modalFlex}
              behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
              <View style={styles.modalHeader}>
                <AppIconButton
                  icon={<X size={20} color={colors.textPrimary} strokeWidth={2} />}
                  onPress={() => setEditingPost(null)}
                  accessibilityLabel="Cancel editing and close"
                  variant="subtle"
                />
                <AppText variant="h4" color="textPrimary">
                  Revise Opportunity
                </AppText>
                <View style={styles.modalHeaderSpacer} />
              </View>

              <ScrollView
                style={styles.modalScroll}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.modalScrollContent}
              >
                {editingFeedback ? (
                  <View style={[styles.feedbackBox, styles.feedbackBoxChanges]}>
                    <View style={styles.feedbackHeaderRow}>
                      <MessageSquare size={14} color={colors.warning} strokeWidth={2} />
                      <AppText variant="label" color="warning">
                        Feedback from {editingFeedback.reviewerName || 'Reviewer'}
                      </AppText>
                    </View>
                    <AppText variant="bodySmall" color="textPrimary">
                      {editingFeedback.comments}
                    </AppText>
                  </View>
                ) : (
                  <AppCard variant="tinted" padding="sm" style={styles.modalNoticeCard}>
                    <AppText variant="bodySmall" color="textSecondary">
                      Update the details below as requested by the Ambassador before resubmitting.
                    </AppText>
                  </AppCard>
                )}

                <View style={styles.modalField}>
                  <AppText variant="label" color="textSecondary" style={styles.modalLabel}>
                    Opportunity Title *
                  </AppText>
                  <TextInput
                    style={[styles.modalInput, editErrors.title ? styles.inputError : null]}
                    value={editTitle}
                    onChangeText={(t) => {
                      setEditTitle(t);
                      clearEditError('title');
                    }}
                    placeholderTextColor={colors.textMuted}
                    accessibilityLabel="Revised Opportunity Title"
                  />
                  {editErrors.title ? (
                    <AppText variant="caption" color="danger" style={styles.errorText} accessibilityRole="alert">
                      {editErrors.title}
                    </AppText>
                  ) : null}
                </View>

                <View style={styles.modalField}>
                  <AppText variant="label" color="textSecondary" style={styles.modalLabel}>
                    Organizing Entity / Company
                  </AppText>
                  <TextInput
                    style={[styles.modalInput, editErrors.organizer ? styles.inputError : null]}
                    value={editOrganizer}
                    onChangeText={(t) => {
                      setEditOrganizer(t);
                      clearEditError('organizer');
                    }}
                    placeholderTextColor={colors.textMuted}
                    accessibilityLabel="Revised Organizing Entity"
                  />
                  {editErrors.organizer ? (
                    <AppText variant="caption" color="danger" style={styles.errorText} accessibilityRole="alert">
                      {editErrors.organizer}
                    </AppText>
                  ) : null}
                </View>

                <View style={styles.modalField}>
                  <AppText variant="label" color="textSecondary" style={styles.modalLabel}>
                    Official Primary Source URL *
                  </AppText>
                  <TextInput
                    style={[styles.modalInput, editErrors.sourceUrl ? styles.inputError : null]}
                    autoCapitalize="none"
                    keyboardType="url"
                    value={editSourceUrl}
                    onChangeText={(t) => {
                      setEditSourceUrl(t);
                      clearEditError('sourceUrl');
                    }}
                    placeholderTextColor={colors.textMuted}
                    accessibilityLabel="Revised Source URL"
                  />
                  {editErrors.sourceUrl ? (
                    <AppText variant="caption" color="danger" style={styles.errorText} accessibilityRole="alert">
                      {editErrors.sourceUrl}
                    </AppText>
                  ) : null}
                </View>

                {editingPost.mode !== 'ONLINE' ? (
                  <View style={styles.modalField}>
                    <AppText variant="label" color="textSecondary" style={styles.modalLabel}>
                      Location / Venue *
                    </AppText>
                    <TextInput
                      style={[styles.modalInput, editErrors.location ? styles.inputError : null]}
                      value={editLocation}
                      onChangeText={(t) => {
                        setEditLocation(t);
                        clearEditError('location');
                      }}
                      placeholderTextColor={colors.textMuted}
                      accessibilityLabel="Revised Location"
                    />
                    {editErrors.location ? (
                      <AppText variant="caption" color="danger" style={styles.errorText} accessibilityRole="alert">
                        {editErrors.location}
                      </AppText>
                    ) : null}
                  </View>
                ) : null}

                <View style={styles.modalField}>
                  <AppText variant="label" color="textSecondary" style={styles.modalLabel}>
                    Application Deadline (YYYY-MM-DD)
                  </AppText>
                  <TextInput
                    style={[styles.modalInput, editErrors.deadline ? styles.inputError : null]}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={colors.textMuted}
                    value={editDeadline}
                    onChangeText={(t) => {
                      setEditDeadline(t);
                      clearEditError('deadline');
                    }}
                    accessibilityLabel="Revised Application Deadline"
                  />
                  {editErrors.deadline ? (
                    <AppText variant="caption" color="danger" style={styles.errorText} accessibilityRole="alert">
                      {editErrors.deadline}
                    </AppText>
                  ) : null}
                </View>

                <View style={styles.modalField}>
                  <AppText variant="label" color="textSecondary" style={styles.modalLabel}>
                    Eligibility Criteria
                  </AppText>
                  <TextInput
                    style={[styles.modalInput, editErrors.eligibility ? styles.inputError : null]}
                    value={editEligibility}
                    onChangeText={(t) => {
                      setEditEligibility(t);
                      clearEditError('eligibility');
                    }}
                    placeholderTextColor={colors.textMuted}
                    accessibilityLabel="Revised Eligibility Criteria"
                  />
                  {editErrors.eligibility ? (
                    <AppText variant="caption" color="danger" style={styles.errorText} accessibilityRole="alert">
                      {editErrors.eligibility}
                    </AppText>
                  ) : null}
                </View>

                <View style={styles.modalField}>
                  <AppText variant="label" color="textSecondary" style={styles.modalLabel}>
                    Description & Key Information *
                  </AppText>
                  <TextInput
                    style={[
                      styles.modalInput,
                      styles.modalTextArea,
                      editErrors.description ? styles.inputError : null
                    ]}
                    multiline
                    numberOfLines={5}
                    value={editDesc}
                    onChangeText={(t) => {
                      setEditDesc(t);
                      clearEditError('description');
                    }}
                    placeholderTextColor={colors.textMuted}
                    accessibilityLabel="Revised Description and Key Information"
                  />
                  {editErrors.description ? (
                    <AppText variant="caption" color="danger" style={styles.errorText} accessibilityRole="alert">
                      {editErrors.description}
                    </AppText>
                  ) : null}
                </View>

                <AppButton
                  label="Resubmit for Review"
                  onPress={handleResubmit}
                  variant="primary"
                  loading={resubmitting}
                  rightIcon={<Send size={16} color={colors.onPrimary} strokeWidth={2} />}
                  accessibilityLabel="Resubmit revised opportunity for Ambassador review"
                  style={styles.modalSubmitBtn}
                />
              </ScrollView>
            </KeyboardAvoidingView>
          </SafeAreaView>
        </Modal>
      ) : null}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background
  },
  header: {
    paddingTop: spacing.s12,
    paddingHorizontal: spacing.s20,
    paddingBottom: spacing.s8,
    backgroundColor: colors.background
  },
  topNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.s12
  },
  headerSubtitle: {
    marginTop: 4
  },
  summaryCard: {
    marginTop: spacing.s16
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.s4
  },
  filterScroll: {
    paddingTop: spacing.s12,
    paddingBottom: spacing.s4,
    gap: spacing.s8
  },
  filterChip: {
    minHeight: 40,
    paddingHorizontal: spacing.s16,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center'
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }]
  },
  listContent: {
    paddingHorizontal: spacing.s20,
    paddingTop: spacing.s8,
    paddingBottom: spacing.s32
  },
  card: {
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
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.s8,
    marginBottom: spacing.s8
  },
  postTitle: {
    marginBottom: 4
  },
  organizerText: {
    marginBottom: spacing.s8
  },
  descText: {
    marginBottom: spacing.s12
  },
  feedbackBox: {
    borderRadius: radius.sm,
    padding: spacing.s12,
    marginBottom: spacing.s12
  },
  feedbackBoxChanges: {
    backgroundColor: colors.warningSurface
  },
  feedbackBoxRejected: {
    backgroundColor: colors.dangerSurface
  },
  feedbackHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4
  },
  feedbackText: {
    lineHeight: 19
  },
  feedbackDate: {
    marginTop: 4
  },
  feedbackNoticeBox: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.sm,
    padding: spacing.s12,
    marginBottom: spacing.s12
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.s12
  },
  datesCol: {
    flex: 1,
    gap: 2
  },
  inQueuePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.s8,
    paddingVertical: 4
  },
  inQueueText: {
    fontWeight: '600'
  },
  modalSafeArea: {
    flex: 1,
    backgroundColor: colors.background
  },
  modalFlex: {
    flex: 1
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.s20,
    paddingVertical: spacing.s12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.background
  },
  modalHeaderSpacer: {
    width: sizes.iconTouchTarget
  },
  modalScroll: {
    flex: 1
  },
  modalScrollContent: {
    padding: spacing.s20,
    paddingBottom: spacing.s40
  },
  modalNoticeCard: {
    marginBottom: spacing.s16
  },
  modalField: {
    marginBottom: spacing.s16
  },
  modalLabel: {
    marginBottom: spacing.s8
  },
  modalInput: {
    minHeight: sizes.inputHeight,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.s16,
    color: colors.textPrimary,
    ...typography.body
  },
  modalTextArea: {
    minHeight: 112,
    paddingTop: spacing.s12,
    textAlignVertical: 'top'
  },
  inputError: {
    borderColor: colors.danger
  },
  errorText: {
    marginTop: spacing.s4
  },
  modalSubmitBtn: {
    marginTop: spacing.s8
  }
});
