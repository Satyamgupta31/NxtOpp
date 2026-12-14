import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { colors, sizes, spacing } from '../theme';
import {
  AppAvatar,
  AppBadge,
  AppButton,
  AppCard,
  AppDivider,
  AppEmptyState,
  AppIconButton,
  AppInput,
  AppInputProps,
  AppSkeleton,
  AppText
} from './ui/index';

// Re-export all Phase 1 design system primitives
export {
  AppAvatar,
  AppBadge,
  AppButton,
  AppCard,
  AppDivider,
  AppEmptyState,
  AppIconButton,
  AppInput,
  AppSkeleton,
  AppText
};

// Backwards-compatible AppTextField used by existing Auth screens (dark/primary surface context)
export const AppTextField: React.FC<AppInputProps> = ({ labelColor = 'onPrimary', ...props }) => (
  <AppInput labelColor={labelColor} {...props} />
);

interface SectionHeadingProps {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const SectionHeading: React.FC<SectionHeadingProps> = ({ title, actionLabel, onAction }) => (
  <View style={styles.sectionHeading}>
    <AppText variant="h4" color="textPrimary">
      {title}
    </AppText>
    {actionLabel && onAction ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={actionLabel}
        hitSlop={spacing.sm}
        onPress={onAction}
        style={({ pressed }) => [styles.textAction, pressed && styles.textActionPressed]}
      >
        <AppText variant="label" color="primary">
          {actionLabel}
        </AppText>
      </Pressable>
    ) : null}
  </View>
);

export const LoadingState: React.FC<{ label?: string }> = ({ label = 'Loading' }) => (
  <View accessibilityRole="progressbar" accessibilityLabel={label} style={styles.loadingState}>
    <ActivityIndicator size="large" color={colors.primary} />
    <AppText variant="bodySmall" color="textSecondary" style={styles.loadingLabel}>
      {label}
    </AppText>
  </View>
);

const styles = StyleSheet.create({
  sectionHeading: {
    minHeight: sizes.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm
  },
  textAction: {
    minHeight: sizes.minTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.xs
  },
  textActionPressed: {
    opacity: 0.65
  },
  loadingState: {
    padding: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center'
  },
  loadingLabel: {
    marginTop: spacing.sm
  }
});
