import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  BackHandler,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  Share,
  StatusBar,
  StyleSheet,
  TextInput,
  View
} from 'react-native';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  Calendar,
  Check,
  Clock,
  Edit3,
  ExternalLink,
  Flag,
  Folder,
  Globe,
  MapPin,
  Share2,
  Sparkles,
  X
} from 'lucide-react-native';
import {
  DiscoveryPostDto,
  PLATFORM_DISCLAIMER,
  ReportReason,
  UpdateSuggestionType
} from '@nxtopp/shared';
import { format } from 'date-fns';
import { MobileApi } from '../services/api';
import { VerifiedBadge } from '../components/VerifiedBadge';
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
import { colors, radius, shadows, sizes, spacing, typography } from '../theme';
import { StudentNavigation } from '../navigation/types';
import { useAuth } from '../auth/AuthContext';
import {
  formatUrgencyLabel,
  isOpportunityExpired,
  isValidApplicationUrl,
  scoreOpportunityForStudent
} from '../services/personalization';
import { SavedEvents } from '../services/savedEvents';

interface DiscoveryDetailScreenProps {
  route: { params: { id: string } };
  navigation: StudentNavigation;
}

const REPORT_REASON_OPTIONS: Array<{ label: string; value: ReportReason }> = [
  { label: 'Inaccurate Information', value: ReportReason.INCORRECT_INFO },
  { label: 'Expired Deadline', value: ReportReason.EXPIRED },
  { label: 'Broken Application Link', value: ReportReason.BROKEN_LINK },
  { label: 'Spam or Promotional', value: ReportReason.SPAM_PROMOTIONAL },
  { label: 'Suspicious or Misleading', value: ReportReason.SUSPICIOUS_MISLEADING },
  { label: 'Duplicate Listing', value: ReportReason.DUPLICATE },
  { label: 'Other Issue', value: ReportReason.OTHER }
];

const UPDATE_SUGGESTION_OPTIONS: Array<{ label: string; value: UpdateSuggestionType }> = [
  { label: 'Deadline Changed', value: UpdateSuggestionType.DEADLINE_CHANGED },
  { label: 'Registration Closed', value: UpdateSuggestionType.REGISTRATION_CLOSED },
  { label: 'Eligibility Updated', value: UpdateSuggestionType.ELIGIBILITY_CHANGED },
  { label: 'Link Broken', value: UpdateSuggestionType.LINK_BROKEN },
  { label: 'Event Cancelled', value: UpdateSuggestionType.EVENT_CANCELLED },
  { label: 'Inaccurate Info', value: UpdateSuggestionType.INCORRECT_INFO },
  { label: 'Other Update', value: UpdateSuggestionType.OTHER }
];

export const DiscoveryDetailScreen: React.FC<DiscoveryDetailScreenProps> = ({
  route,
  navigation
}) => {
  const { id } = route.params;
  const { user } = useAuth();

  const [post, setPost] = useState<DiscoveryPostDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [isSaved, setIsSaved] = useState(false);
  const [savingInFlight, setSavingInFlight] = useState(false);

  const [relatedPosts, setRelatedPosts] = useState<DiscoveryPostDto[]>([]);

  // Report Modal State
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState<ReportReason>(ReportReason.INCORRECT_INFO);
  const [reportDesc, setReportDesc] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  // Suggest Update Modal State
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [updateType, setUpdateType] = useState<UpdateSuggestionType>(
    UpdateSuggestionType.DEADLINE_CHANGED
  );
  const [updateDesc, setUpdateDesc] = useState('');
  const [submittingUpdate, setSubmittingUpdate] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  const fetchRelated = useCallback(async (currentPost: DiscoveryPostDto) => {
    try {
      const res = await MobileApi.getPosts({
        categoryId: currentPost.categoryId || undefined,
        type: currentPost.type,
        limit: 4
      });
      if (res.success && Array.isArray(res.data)) {
        setRelatedPosts(res.data.filter((p) => p.id !== currentPost.id).slice(0, 3));
      }
    } catch {
      setRelatedPosts([]);
    }
  }, []);

  const fetchDetails = useCallback(async () => {
    setFetchError(null);
    try {
      const res = await MobileApi.getPostById(id);
      if (res.success && res.data) {
        setPost(res.data);
        setIsSaved(Boolean(res.data.isSaved));
        fetchRelated(res.data);
      } else {
        setFetchError(res.error?.message || 'Opportunity not found or no longer available.');
      }
    } catch {
      setFetchError('Unable to connect. Please check your internet connection and try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id, fetchRelated]);

  useEffect(() => {
    fetchDetails();
  }, [fetchDetails]);

  useEffect(() => {
    const unsubscribe = SavedEvents.subscribe((postId, savedStatus) => {
      if (postId === id) {
        setIsSaved(savedStatus);
      }
    });
    return unsubscribe;
  }, [id]);

  // Hardware back button for modals
  useEffect(() => {
    if (!showReportModal && !showUpdateModal) return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (showReportModal) setShowReportModal(false);
      if (showUpdateModal) setShowUpdateModal(false);
      return true;
    });
    return () => subscription.remove();
  }, [showReportModal, showUpdateModal]);

  const handleRefresh = () => {
    if (refreshing || loading) return;
    setRefreshing(true);
    fetchDetails();
  };

  const handleToggleSave = async () => {
    if (savingInFlight || !post) return;
    setSavingInFlight(true);

    const previousState = isSaved;
    const nextState = !previousState;
    setIsSaved(nextState);

    try {
      const res = nextState
        ? await MobileApi.savePost(id)
        : await MobileApi.unsavePost(id);

      if (!res.success) {
        setIsSaved(previousState);
        Alert.alert(
          'Bookmark Error',
          res.error?.message || 'Could not update bookmark. Please try again.'
        );
      }
    } catch {
      setIsSaved(previousState);
      Alert.alert(
        'Connection Error',
        'Network error while updating bookmark. Please check your connection.'
      );
    } finally {
      setSavingInFlight(false);
    }
  };

  const handleShare = async () => {
    if (!post) return;
    try {
      const shareMessage = `${post.title}\nOrganized by: ${post.organizer}\n\nDiscover verified academic opportunities on NxtOpp:\n${post.sourceUrl}`;
      await Share.share(
        Platform.select({
          ios: {
            title: post.title,
            url: post.sourceUrl,
            message: shareMessage
          },
          default: {
            title: post.title,
            message: shareMessage
          }
        })
      );
    } catch {
      // Dismissed by user
    }
  };

  const isExpired = useMemo(() => {
    return isOpportunityExpired(post?.deadline);
  }, [post?.deadline]);

  const hasValidUrl = useMemo(() => {
    return Boolean(post?.sourceUrl && isValidApplicationUrl(post.sourceUrl));
  }, [post?.sourceUrl]);

  const urgencyLabel = useMemo(() => {
    if (!post?.deadline) return 'Ongoing';
    return formatUrgencyLabel(post.deadline);
  }, [post?.deadline]);

  const personalizedReasons = useMemo(() => {
    if (!post || !user?.profile) return [];
    return scoreOpportunityForStudent(post, user.profile).matchReasons;
  }, [post, user?.profile]);

  const handleApplyNow = async () => {
    if (!post) return;

    if (isExpired) {
      Alert.alert(
        'Application Closed',
        'The deadline for this opportunity has already passed. Applications are no longer accepted.'
      );
      return;
    }

    if (!hasValidUrl) {
      Alert.alert(
        'Link Unavailable',
        'The official application link for this opportunity is invalid or missing.'
      );
      return;
    }

    try {
      const canOpen = await Linking.canOpenURL(post.sourceUrl);
      if (canOpen) {
        await Linking.openURL(post.sourceUrl);
      } else {
        Alert.alert('Unable to Open Link', 'Your device cannot open this application URL.');
      }
    } catch {
      Alert.alert('Error', 'Failed to open the application link. Please check your connection.');
    }
  };

  const handleSubmitReport = async () => {
    if (submittingReport) return;
    if (reportDesc.trim().length < 5) {
      setReportError('Please provide at least 5 characters describing the issue.');
      return;
    }

    setSubmittingReport(true);
    setReportError(null);

    try {
      const res = await MobileApi.reportPost(id, {
        reason: reportReason,
        description: reportDesc.trim()
      });

      if (res.success) {
        setShowReportModal(false);
        setReportDesc('');
        Alert.alert(
          'Report Submitted',
          'Thank you for keeping NxtOpp trustworthy. Campus Ambassadors and moderators will review this listing.'
        );
      } else {
        setReportError(res.error?.message || 'Failed to submit report. Please try again.');
      }
    } catch {
      setReportError('Network error submitting report. Please check your connection.');
    } finally {
      setSubmittingReport(false);
    }
  };

  const handleSubmitUpdateSuggestion = async () => {
    if (submittingUpdate) return;
    if (updateDesc.trim().length < 5) {
      setUpdateError('Please provide at least 5 characters describing the suggested update.');
      return;
    }

    setSubmittingUpdate(true);
    setUpdateError(null);

    try {
      const res = await MobileApi.suggestUpdate(id, {
        type: updateType,
        description: updateDesc.trim()
      });

      if (res.success) {
        setShowUpdateModal(false);
        setUpdateDesc('');
        Alert.alert(
          'Suggestion Received',
          'Thank you. Your update suggestion has been queued for moderator review.'
        );
      } else {
        setUpdateError(res.error?.message || 'Failed to submit update suggestion.');
      }
    } catch {
      setUpdateError('Network error submitting suggestion. Please check your connection.');
    } finally {
      setSubmittingUpdate(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
        <View style={styles.navBar}>
          <AppIconButton
            icon={<ArrowLeft size={20} color={colors.textPrimary} strokeWidth={2} />}
            onPress={() => navigation.goBack()}
            accessibilityLabel="Go back"
            variant="surface"
          />
        </View>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <AppSkeleton width={110} height={24} borderRadius={radius.xs} style={styles.skeletonLine} />
          <AppSkeleton width="90%" height={30} style={styles.skeletonLine} />
          <AppSkeleton width="55%" height={18} style={styles.skeletonSpacer} />
          {[0, 1, 2].map((idx) => (
            <AppCard key={idx} variant="elevated" padding="md" shadow="xs" style={styles.sectionCard}>
              <AppSkeleton width="40%" height={16} style={styles.skeletonLine} />
              <AppSkeleton width="100%" height={18} style={styles.skeletonLine} />
              <AppSkeleton width="75%" height={16} />
            </AppCard>
          ))}
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (fetchError || !post) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
        <View style={styles.navBar}>
          <AppIconButton
            icon={<ArrowLeft size={20} color={colors.textPrimary} strokeWidth={2} />}
            onPress={() => navigation.goBack()}
            accessibilityLabel="Go back"
            variant="surface"
          />
        </View>
        <View style={styles.errorStateWrap}>
          <AppCard variant="outlined" padding="lg">
            <AppEmptyState
              icon={<AlertCircle size={26} color={colors.danger} strokeWidth={1.8} />}
              title="Opportunity Unavailable"
              description={fetchError || 'Opportunity not found or no longer available.'}
              actionLabel="Retry Loading"
              onAction={fetchDetails}
            />
            <AppButton
              label="Return to Discoveries"
              onPress={() => navigation.goBack()}
              variant="ghost"
              size="sm"
            />
          </AppCard>
        </View>
      </SafeAreaView>
    );
  }

  const formattedDeadline = post.deadline
    ? format(new Date(post.deadline), 'dd MMMM yyyy')
    : 'Rolling / Open Submission';

  const formattedEventDate = post.eventDate
    ? format(new Date(post.eventDate), 'dd MMMM yyyy')
    : null;

  const formattedPublishedDate = post.publishedAt
    ? format(new Date(post.publishedAt), 'dd MMM yyyy')
    : null;

  const modeLabel =
    post.mode === 'ONLINE'
      ? 'Remote / Online'
      : post.mode
        ? post.mode.replace('_', ' ')
        : 'Not specified';

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />

      {/* Top Navigation Bar */}
      <View style={styles.navBar}>
        <AppIconButton
          icon={<ArrowLeft size={20} color={colors.textPrimary} strokeWidth={2} />}
          onPress={() => navigation.goBack()}
          accessibilityLabel="Go back"
          variant="surface"
        />

        <View style={styles.navActions}>
          <AppIconButton
            icon={<Share2 size={19} color={colors.textPrimary} strokeWidth={2} />}
            onPress={handleShare}
            accessibilityLabel="Share opportunity"
            variant="surface"
          />
          <AppIconButton
            icon={
              <Bookmark
                size={19}
                color={isSaved ? colors.accentDark : colors.textPrimary}
                fill={isSaved ? colors.accent : 'transparent'}
                strokeWidth={2}
              />
            }
            onPress={handleToggleSave}
            disabled={savingInFlight}
            accessibilityLabel={isSaved ? 'Remove from saved' : 'Save opportunity'}
            variant="surface"
            style={isSaved ? styles.navBookmarkActive : undefined}
          />
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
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
        {/* Expired Opportunity Banner */}
        {isExpired ? (
          <View style={styles.expiredBanner} accessibilityRole="alert">
            <AlertTriangle size={20} color={colors.danger} strokeWidth={2} />
            <View style={styles.expiredTextCol}>
              <AppText variant="label" color="danger">
                Application Deadline Passed
              </AppText>
              <AppText variant="bodySmall" color="danger">
                Closed on {formattedDeadline}. Applications are no longer accepted.
              </AppText>
            </View>
          </View>
        ) : null}

        {/* Editorial Hero Section */}
        <View style={styles.heroSection}>
          <View style={styles.badgeRow}>
            {post.category ? (
              <AppBadge label={post.category.name} variant="secondary" size="sm" />
            ) : null}
            <AppBadge label={post.type.replace(/_/g, ' ')} variant="info" size="sm" />
            {post.mode ? <AppBadge label={modeLabel} variant="neutral" size="sm" /> : null}
            {!isExpired && urgencyLabel && urgencyLabel !== 'Ongoing' ? (
              <AppBadge
                label={urgencyLabel}
                variant="warning"
                size="sm"
                icon={<Clock size={11} color={colors.warning} strokeWidth={2.2} />}
              />
            ) : null}
          </View>

          <AppText variant="h1" color="textPrimary" style={styles.title}>
            {post.title}
          </AppText>

          <AppText variant="bodyLarge" color="primaryLight" style={styles.organizer}>
            Organized by {post.organizer}
          </AppText>

          {post.location ? (
            <View style={styles.locationRow}>
              <MapPin size={15} color={colors.textSecondary} strokeWidth={2} />
              <AppText variant="bodySmall" color="textSecondary">
                {post.location}
              </AppText>
            </View>
          ) : null}

          {post.verification ? (
            <AppCard variant="tinted" padding="sm" style={styles.verificationCard}>
              <View style={styles.verificationHeader}>
                <VerifiedBadge ambassadorName={post.verification.ambassador?.name} size="md" />
                <AppText variant="caption" color="textMuted">
                  Verified {format(new Date(post.verification.verifiedAt), 'dd MMM yyyy')}
                </AppText>
              </View>
              {post.verification.notes ? (
                <AppText variant="bodySmall" color="textSecondary" style={styles.verificationNotes}>
                  {post.verification.notes}
                </AppText>
              ) : null}
            </AppCard>
          ) : null}
        </View>

        {/* Key Details */}
        <AppText variant="h4" color="textPrimary" style={styles.sectionHeading}>
          Key details
        </AppText>
        <AppCard variant="elevated" padding="md" shadow="xs" style={styles.sectionCard}>
          <View style={styles.detailRow}>
            <View style={styles.detailIconBox}>
              <Calendar
                size={17}
                color={isExpired ? colors.danger : colors.primary}
                strokeWidth={2}
              />
            </View>
            <View style={styles.detailTextCol}>
              <AppText variant="caption" color="textMuted">
                APPLICATION DEADLINE
              </AppText>
              <AppText
                variant="body"
                color={isExpired ? 'danger' : 'textPrimary'}
                style={styles.detailValue}
              >
                {formattedDeadline}
              </AppText>
            </View>
          </View>

          <AppDivider verticalSpacing={spacing.s12} />

          <View style={styles.detailRow}>
            <View style={styles.detailIconBox}>
              <Globe size={17} color={colors.primary} strokeWidth={2} />
            </View>
            <View style={styles.detailTextCol}>
              <AppText variant="caption" color="textMuted">
                WORK MODE
              </AppText>
              <AppText variant="body" color="textPrimary" style={styles.detailValue}>
                {modeLabel}
              </AppText>
            </View>
          </View>

          {post.category ? (
            <>
              <AppDivider verticalSpacing={spacing.s12} />
              <View style={styles.detailRow}>
                <View style={styles.detailIconBox}>
                  <Folder size={17} color={colors.primary} strokeWidth={2} />
                </View>
                <View style={styles.detailTextCol}>
                  <AppText variant="caption" color="textMuted">
                    CATEGORY
                  </AppText>
                  <AppText variant="body" color="textPrimary" style={styles.detailValue}>
                    {post.category.name}
                  </AppText>
                </View>
              </View>
            </>
          ) : null}

          {formattedEventDate ? (
            <>
              <AppDivider verticalSpacing={spacing.s12} />
              <View style={styles.detailRow}>
                <View style={styles.detailIconBox}>
                  <Calendar size={17} color={colors.primary} strokeWidth={2} />
                </View>
                <View style={styles.detailTextCol}>
                  <AppText variant="caption" color="textMuted">
                    EVENT DATE
                  </AppText>
                  <AppText variant="body" color="textPrimary" style={styles.detailValue}>
                    {formattedEventDate}
                  </AppText>
                </View>
              </View>
            </>
          ) : null}

          {formattedPublishedDate ? (
            <>
              <AppDivider verticalSpacing={spacing.s12} />
              <View style={styles.detailRow}>
                <View style={styles.detailIconBox}>
                  <Clock size={17} color={colors.primary} strokeWidth={2} />
                </View>
                <View style={styles.detailTextCol}>
                  <AppText variant="caption" color="textMuted">
                    PUBLISHED
                  </AppText>
                  <AppText variant="body" color="textPrimary" style={styles.detailValue}>
                    {formattedPublishedDate}
                  </AppText>
                </View>
              </View>
            </>
          ) : null}
        </AppCard>

        {/* Eligibility & Requirements */}
        <AppText variant="h4" color="textPrimary" style={styles.sectionHeading}>
          Eligibility & requirements
        </AppText>
        <AppCard variant="elevated" padding="md" shadow="xs" style={styles.sectionCard}>
          {personalizedReasons.length > 0 ? (
            <View style={styles.matchBox}>
              <View style={styles.matchHeader}>
                <Sparkles size={15} color={colors.primary} strokeWidth={2} />
                <AppText variant="label" color="primary">
                  Profile match highlights
                </AppText>
              </View>
              {personalizedReasons.map((reason, idx) => (
                <View key={idx} style={styles.matchItem}>
                  <Check size={14} color={colors.success} strokeWidth={2.3} />
                  <AppText variant="bodySmall" color="textPrimary" style={styles.matchReasonText}>
                    {reason}
                  </AppText>
                </View>
              ))}
            </View>
          ) : null}

          {post.eligibility && post.eligibility.trim().length > 0 ? (
            <AppText variant="body" color="textPrimary" style={styles.bodyParagraph}>
              {post.eligibility}
            </AppText>
          ) : (
            <AppText variant="bodySmall" color="textSecondary" style={styles.bodyParagraph}>
              Specific eligibility criteria were not specified by the organizer. Please review the
              official website to confirm your eligibility before applying.
            </AppText>
          )}

          {post.tags && post.tags.length > 0 ? (
            <>
              <AppDivider verticalSpacing={spacing.s12} />
              <AppText variant="caption" color="textMuted" style={styles.tagsLabel}>
                TARGET SKILLS & DISCIPLINES
              </AppText>
              <View style={styles.tagsRow}>
                {post.tags.map((tag, idx) => (
                  <AppBadge key={idx} label={tag} variant="neutral" size="md" />
                ))}
              </View>
            </>
          ) : null}
        </AppCard>

        {/* About this Opportunity */}
        <AppText variant="h4" color="textPrimary" style={styles.sectionHeading}>
          About this opportunity
        </AppText>
        <AppCard variant="elevated" padding="md" shadow="xs" style={styles.sectionCard}>
          {post.description && post.description.trim().length > 0 ? (
            <AppText variant="body" color="textPrimary" style={styles.bodyParagraph}>
              {post.description}
            </AppText>
          ) : (
            <AppText variant="bodySmall" color="textSecondary">
              No detailed description provided. Visit the official website for complete details.
            </AppText>
          )}
        </AppCard>

        {/* Related Discoveries */}
        {relatedPosts.length > 0 ? (
          <>
            <AppText variant="h4" color="textPrimary" style={styles.sectionHeading}>
              Related opportunities
            </AppText>
            <View style={styles.relatedList}>
              {relatedPosts.map((related) => (
                <AppCard
                  key={related.id}
                  variant="elevated"
                  padding="md"
                  shadow="xs"
                  onPress={() => navigation.navigate('DiscoveryDetail', { id: related.id })}
                  accessibilityLabel={`View ${related.title}`}
                  style={styles.relatedCard}
                >
                  <View style={styles.relatedTopRow}>
                    <AppBadge
                      label={related.type.replace(/_/g, ' ')}
                      variant="info"
                      size="sm"
                    />
                    <AppText variant="caption" color="textMuted">
                      {related.deadline ? format(new Date(related.deadline), 'dd MMM') : 'Rolling'}
                    </AppText>
                  </View>
                  <AppText variant="cardTitle" color="textPrimary" numberOfLines={2}>
                    {related.title}
                  </AppText>
                  <AppText variant="label" color="primaryLight" numberOfLines={1} style={styles.relatedOrg}>
                    by {related.organizer}
                  </AppText>
                </AppCard>
              ))}
            </View>
          </>
        ) : null}

        {/* Community Feedback: Suggest Update & Report */}
        <AppCard variant="outlined" padding="none" style={styles.sectionCard}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Suggest an update to this listing"
            style={({ pressed }) => [styles.actionRow, pressed && styles.actionRowPressed]}
            onPress={() => setShowUpdateModal(true)}
          >
            <Edit3 size={17} color={colors.primary} strokeWidth={2} />
            <AppText variant="bodySmall" color="textPrimary" style={styles.actionRowText}>
              Suggest an update
            </AppText>
          </Pressable>

          <AppDivider verticalSpacing={0} />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Report inaccurate or misleading information"
            style={({ pressed }) => [styles.actionRow, pressed && styles.actionRowPressed]}
            onPress={() => setShowReportModal(true)}
          >
            <Flag size={17} color={colors.danger} strokeWidth={2} />
            <AppText variant="bodySmall" color="danger" style={styles.actionRowText}>
              Report inaccurate or misleading information
            </AppText>
          </Pressable>
        </AppCard>

        {/* Official Platform Disclaimer */}
        <AppText variant="caption" color="textMuted" style={styles.disclaimer}>
          {PLATFORM_DISCLAIMER}
        </AppText>
      </ScrollView>

      {/* Sticky Bottom Application Action Bar */}
      <View style={styles.bottomBar}>
        <View style={styles.bottomMeta}>
          <AppText variant="caption" color="textMuted">
            {isExpired ? 'Closed' : 'Deadline'}
          </AppText>
          <AppText
            variant="label"
            color={isExpired ? 'danger' : 'textPrimary'}
            numberOfLines={1}
          >
            {post.deadline ? format(new Date(post.deadline), 'dd MMM yyyy') : 'Rolling'}
          </AppText>
        </View>

        <AppIconButton
          icon={
            <Bookmark
              size={20}
              color={isSaved ? colors.accentDark : colors.textPrimary}
              fill={isSaved ? colors.accent : 'transparent'}
              strokeWidth={2}
            />
          }
          onPress={handleToggleSave}
          disabled={savingInFlight}
          accessibilityLabel={isSaved ? 'Remove bookmark' : 'Save bookmark'}
          variant="subtle"
          style={isSaved ? styles.navBookmarkActive : undefined}
        />

        <AppButton
          label={
            isExpired
              ? 'Application Closed'
              : !hasValidUrl
                ? 'Link Unavailable'
                : 'Apply on Official Site'
          }
          onPress={handleApplyNow}
          variant="primary"
          disabled={isExpired || !hasValidUrl}
          rightIcon={
            !isExpired && hasValidUrl ? (
              <ExternalLink size={16} color={colors.onPrimary} strokeWidth={2.2} />
            ) : undefined
          }
          style={styles.bottomApplyBtn}
        />
      </View>

      {/* Suggest Update Modal */}
      <Modal
        visible={showUpdateModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowUpdateModal(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <View>
                <AppText variant="h3" color="textPrimary">
                  Suggest an Update
                </AppText>
                <AppText variant="caption" color="textSecondary">
                  Suggestions are reviewed by moderators before publishing.
                </AppText>
              </View>
              <AppIconButton
                icon={<X size={20} color={colors.textPrimary} strokeWidth={2} />}
                onPress={() => setShowUpdateModal(false)}
                accessibilityLabel="Close update suggestion dialog"
                variant="subtle"
              />
            </View>

            <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
              {updateError ? (
                <View style={styles.modalErrorBanner} accessibilityRole="alert">
                  <AlertCircle size={16} color={colors.danger} strokeWidth={2} />
                  <AppText variant="bodySmall" color="danger" style={styles.modalErrorText}>
                    {updateError}
                  </AppText>
                </View>
              ) : null}

              <AppText variant="label" color="textSecondary" style={styles.modalSectionLabel}>
                WHAT NEEDS UPDATING?
              </AppText>
              <View style={styles.reasonList}>
                {UPDATE_SUGGESTION_OPTIONS.map((opt) => {
                  const active = updateType === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: active }}
                      style={[styles.reasonOption, active && styles.reasonOptionActive]}
                      onPress={() => setUpdateType(opt.value)}
                    >
                      <View style={[styles.radioCircle, active && styles.radioCircleActive]}>
                        {active ? <View style={styles.radioInner} /> : null}
                      </View>
                      <AppText
                        variant="bodySmall"
                        color={active ? 'primary' : 'textPrimary'}
                        style={active ? styles.reasonLabelActive : undefined}
                      >
                        {opt.label}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>

              <AppText variant="label" color="textSecondary" style={styles.modalSectionLabel}>
                DETAILS (MIN 5 CHARACTERS)
              </AppText>
              <TextInput
                style={styles.modalInput}
                placeholder="Share the corrected deadline, link, or criteria..."
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={4}
                value={updateDesc}
                onChangeText={(text) => {
                  setUpdateDesc(text);
                  if (updateError) setUpdateError(null);
                }}
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <AppButton
                label="Cancel"
                onPress={() => setShowUpdateModal(false)}
                variant="outline"
                disabled={submittingUpdate}
                style={styles.modalBtn}
              />
              <AppButton
                label="Submit Suggestion"
                onPress={handleSubmitUpdateSuggestion}
                variant="primary"
                loading={submittingUpdate}
                style={styles.modalBtn}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Community Report Modal */}
      <Modal
        visible={showReportModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowReportModal(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <View>
                <AppText variant="h3" color="textPrimary">
                  Report Opportunity
                </AppText>
                <AppText variant="caption" color="textSecondary">
                  Moderators review reports to keep listings accurate.
                </AppText>
              </View>
              <AppIconButton
                icon={<X size={20} color={colors.textPrimary} strokeWidth={2} />}
                onPress={() => setShowReportModal(false)}
                accessibilityLabel="Close report dialog"
                variant="subtle"
              />
            </View>

            <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
              {reportError ? (
                <View style={styles.modalErrorBanner} accessibilityRole="alert">
                  <AlertCircle size={16} color={colors.danger} strokeWidth={2} />
                  <AppText variant="bodySmall" color="danger" style={styles.modalErrorText}>
                    {reportError}
                  </AppText>
                </View>
              ) : null}

              <AppText variant="label" color="textSecondary" style={styles.modalSectionLabel}>
                REASON FOR REPORT
              </AppText>
              <View style={styles.reasonList}>
                {REPORT_REASON_OPTIONS.map((opt) => {
                  const active = reportReason === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: active }}
                      style={[styles.reasonOption, active && styles.reasonOptionActive]}
                      onPress={() => setReportReason(opt.value)}
                    >
                      <View style={[styles.radioCircle, active && styles.radioCircleActive]}>
                        {active ? <View style={styles.radioInner} /> : null}
                      </View>
                      <AppText
                        variant="bodySmall"
                        color={active ? 'primary' : 'textPrimary'}
                        style={active ? styles.reasonLabelActive : undefined}
                      >
                        {opt.label}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>

              <AppText variant="label" color="textSecondary" style={styles.modalSectionLabel}>
                ADDITIONAL DETAILS (MIN 5 CHARACTERS)
              </AppText>
              <TextInput
                style={styles.modalInput}
                placeholder="Explain what is inaccurate, broken, or misleading..."
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={4}
                value={reportDesc}
                onChangeText={(text) => {
                  setReportDesc(text);
                  if (reportError) setReportError(null);
                }}
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <AppButton
                label="Cancel"
                onPress={() => setShowReportModal(false)}
                variant="outline"
                disabled={submittingReport}
                style={styles.modalBtn}
              />
              <AppButton
                label="Submit Report"
                onPress={handleSubmitReport}
                variant="primary"
                loading={submittingReport}
                style={styles.modalBtn}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background
  },
  navBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.s20,
    paddingVertical: spacing.s12,
    backgroundColor: colors.background
  },
  navActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s8
  },
  navBookmarkActive: {
    backgroundColor: colors.warningSurface,
    borderColor: colors.accent
  },
  scroll: {
    flex: 1
  },
  scrollContent: {
    paddingHorizontal: spacing.s20,
    paddingBottom: spacing.s32
  },
  skeletonLine: {
    marginBottom: spacing.s8
  },
  skeletonSpacer: {
    marginBottom: spacing.s20
  },
  errorStateWrap: {
    flex: 1,
    padding: spacing.s20,
    justifyContent: 'center'
  },
  expiredBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s12,
    backgroundColor: colors.dangerSurface,
    borderRadius: radius.md,
    padding: spacing.s16,
    marginBottom: spacing.s16
  },
  expiredTextCol: {
    flex: 1,
    gap: 2
  },
  heroSection: {
    marginBottom: spacing.s24
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s8,
    marginBottom: spacing.s12
  },
  title: {
    marginBottom: spacing.s8
  },
  organizer: {
    fontWeight: '600',
    marginBottom: spacing.s8
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: spacing.s12
  },
  verificationCard: {
    marginTop: spacing.s8
  },
  verificationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.s8
  },
  verificationNotes: {
    marginTop: spacing.s8
  },
  sectionHeading: {
    marginBottom: spacing.s12
  },
  sectionCard: {
    marginBottom: spacing.s24
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s12
  },
  detailIconBox: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center'
  },
  detailTextCol: {
    flex: 1
  },
  detailValue: {
    fontWeight: '600',
    marginTop: 2
  },
  matchBox: {
    backgroundColor: colors.secondary,
    borderRadius: radius.md,
    padding: spacing.s12,
    marginBottom: spacing.s12,
    gap: 6
  },
  matchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2
  },
  matchItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  matchReasonText: {
    flex: 1
  },
  bodyParagraph: {
    lineHeight: 22
  },
  tagsLabel: {
    marginBottom: spacing.s8,
    letterSpacing: 0.5
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s8
  },
  relatedList: {
    gap: spacing.s12,
    marginBottom: spacing.s24
  },
  relatedCard: {
    gap: 4
  },
  relatedTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4
  },
  relatedOrg: {
    marginTop: 2
  },
  actionRow: {
    minHeight: sizes.buttonHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s12,
    paddingHorizontal: spacing.s16
  },
  actionRowPressed: {
    backgroundColor: colors.surfaceAlt
  },
  actionRowText: {
    fontWeight: '600'
  },
  disclaimer: {
    textAlign: 'center',
    marginBottom: spacing.s16
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s12,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: spacing.s16,
    paddingVertical: spacing.s12,
    paddingBottom: Platform.OS === 'android' ? spacing.s16 : spacing.s12,
    ...shadows.md
  },
  bottomMeta: {
    maxWidth: 96
  },
  bottomApplyBtn: {
    flex: 1
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end'
  },
  modalContainer: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    maxHeight: '88%',
    paddingTop: spacing.s20,
    ...shadows.lg
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.s20,
    paddingBottom: spacing.s16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.s12
  },
  modalBody: {
    paddingHorizontal: spacing.s20,
    paddingTop: spacing.s16
  },
  modalErrorBanner: {
    backgroundColor: colors.dangerSurface,
    borderRadius: radius.sm,
    padding: spacing.s12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s8,
    marginBottom: spacing.s12
  },
  modalErrorText: {
    flex: 1
  },
  modalSectionLabel: {
    letterSpacing: 0.5,
    marginBottom: spacing.s8,
    marginTop: spacing.s4
  },
  reasonList: {
    gap: spacing.s8,
    marginBottom: spacing.s16
  },
  reasonOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s12,
    paddingHorizontal: spacing.s12,
    paddingVertical: spacing.s12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt
  },
  reasonOptionActive: {
    borderColor: colors.primary,
    backgroundColor: colors.secondary
  },
  reasonLabelActive: {
    fontWeight: '700'
  },
  radioCircle: {
    width: 18,
    height: 18,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center'
  },
  radioCircleActive: {
    borderColor: colors.primary
  },
  radioInner: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
    backgroundColor: colors.primary
  },
  modalInput: {
    minHeight: 96,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    padding: spacing.s12,
    color: colors.textPrimary,
    ...typography.body,
    textAlignVertical: 'top',
    marginBottom: spacing.s24
  },
  modalFooter: {
    flexDirection: 'row',
    gap: spacing.s12,
    paddingHorizontal: spacing.s20,
    paddingVertical: spacing.s16,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface
  },
  modalBtn: {
    flex: 1
  }
});
