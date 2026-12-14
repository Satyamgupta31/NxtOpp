import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Bookmark, Check, Clock, Sparkles } from 'lucide-react-native';
import { DiscoveryPostDto, EligibilityState } from '@nxtopp/shared';
import { format } from 'date-fns';
import { colors, radius, sizes, spacing } from '../theme';
import { AppBadge, AppCard, AppDivider, AppText } from './ui';
import { VerifiedBadge } from './VerifiedBadge';

interface DiscoveryCardProps {
  post: DiscoveryPostDto;
  onPress: () => void;
  onSave?: () => void;
  isSaved?: boolean;
  matchReason?: string;
  urgencyLabel?: string;
  eligibilityState?: EligibilityState;
}

export const DiscoveryCard: React.FC<DiscoveryCardProps> = ({
  post,
  onPress,
  onSave,
  isSaved,
  matchReason,
  urgencyLabel,
  eligibilityState
}) => {
  const formattedDeadline = post.deadline
    ? format(new Date(post.deadline), 'dd MMM yyyy')
    : 'Ongoing / Rolling';

  return (
    <AppCard
      variant="elevated"
      padding="md"
      shadow="sm"
      onPress={onPress}
      accessibilityLabel={`Open opportunity ${post.title}`}
      style={styles.card}
    >
      <View style={styles.header}>
        <View style={styles.badgeGroup}>
          <AppBadge label={post.type.replace('_', ' ')} variant="info" size="sm" />
          {post.mode ? (
            <AppBadge label={post.mode} variant="neutral" size="sm" />
          ) : null}
          {eligibilityState === EligibilityState.ELIGIBLE ? (
            <AppBadge
              label="Eligible"
              variant="success"
              size="sm"
              icon={<Check size={11} color={colors.success} strokeWidth={2.5} />}
            />
          ) : null}
          {urgencyLabel ? (
            <AppBadge
              label={urgencyLabel}
              variant="warning"
              size="sm"
              icon={<Clock size={11} color={colors.warning} strokeWidth={2.2} />}
            />
          ) : null}
        </View>

        {post.status === 'APPROVED' ? (
          <View style={styles.verifiedRow}>
            <VerifiedBadge ambassadorName={post.verification?.ambassador?.name} size="sm" />
          </View>
        ) : null}

        {eligibilityState === EligibilityState.UNKNOWN ? (
          <View style={styles.eligibilityCheckRow}>
            <AppBadge label="Check eligibility details" variant="neutral" size="sm" />
          </View>
        ) : null}
      </View>

      {matchReason ? (
        <View style={styles.matchBanner}>
          <Sparkles size={12} color={colors.primary} strokeWidth={2} />
          <AppText variant="caption" color="onSecondary" style={styles.matchText}>
            {matchReason}
          </AppText>
        </View>
      ) : null}

      <AppText variant="cardTitle" color="textPrimary" numberOfLines={2} style={styles.title}>
        {post.title}
      </AppText>

      <AppText variant="label" color="primaryLight" numberOfLines={1} style={styles.organizer}>
        by {post.organizer}
      </AppText>

      <AppText variant="bodySmall" color="textSecondary" numberOfLines={2} style={styles.description}>
        {post.description}
      </AppText>

      <AppDivider verticalSpacing={spacing.s8} />

      <View style={styles.footer}>
        <View style={styles.metaItem}>
          <AppText variant="bodySmall" color="textMuted">
            Deadline:
          </AppText>
          <AppText variant="label" color="textPrimary">
            {formattedDeadline}
          </AppText>
        </View>

        {onSave ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isSaved ? `Remove ${post.title} from saved` : `Save ${post.title}`}
            accessibilityState={{ selected: Boolean(isSaved) }}
            style={({ pressed }) => [
              styles.saveBtn,
              isSaved && styles.saveBtnActive,
              pressed && styles.saveBtnPressed
            ]}
            onPress={onSave}
          >
            <Bookmark
              size={14}
              color={isSaved ? colors.accentDark : colors.textSecondary}
              fill={isSaved ? colors.accent : 'transparent'}
              strokeWidth={2}
            />
            <AppText
              variant="label"
              color={isSaved ? 'accentDark' : 'textSecondary'}
            >
              {isSaved ? 'Saved' : 'Save'}
            </AppText>
          </Pressable>
        ) : null}
      </View>
    </AppCard>
  );
};

const styles = StyleSheet.create({
  card: {
    marginBottom: spacing.s12
  },
  header: {
    flexDirection: 'column',
    alignItems: 'stretch',
    marginBottom: spacing.s8
  },
  badgeGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s8
  },
  verifiedRow: {
    marginTop: spacing.s8
  },
  eligibilityCheckRow: {
    marginTop: spacing.s8
  },
  matchBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.s4,
    backgroundColor: colors.secondary,
    borderRadius: radius.xs,
    paddingHorizontal: spacing.s8,
    paddingVertical: spacing.s4,
    marginBottom: spacing.s8
  },
  matchText: {
    fontWeight: '600'
  },
  title: {
    minWidth: 0,
    marginBottom: spacing.s4
  },
  organizer: {
    marginBottom: spacing.s8
  },
  description: {
    minWidth: 0,
    marginBottom: spacing.s4
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    gap: spacing.s4
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s4,
    flexShrink: 0,
    minWidth: sizes.minTouchTarget,
    minHeight: sizes.minTouchTarget,
    paddingHorizontal: spacing.s12,
    borderRadius: radius.sm
  },
  saveBtnActive: {
    backgroundColor: colors.warningSurface
  },
  saveBtnPressed: {
    opacity: 0.75
  }
});
