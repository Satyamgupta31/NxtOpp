import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Inbox } from 'lucide-react-native';
import { colors, radius, spacing } from '../../theme';
import { AppText } from './AppText';
import { AppButton } from './AppButton';

export interface AppEmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}

export const AppEmptyState: React.FC<AppEmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  style
}) => {
  return (
    <View style={[styles.container, style]}>
      <View style={styles.iconCircle}>
        {icon || <Inbox size={26} color={colors.primary} strokeWidth={1.8} />}
      </View>
      <AppText variant="h4" color="textPrimary" align="center" style={styles.title}>
        {title}
      </AppText>
      {description ? (
        <AppText variant="body" color="textSecondary" align="center" style={styles.description}>
          {description}
        </AppText>
      ) : null}
      {actionLabel && onAction ? (
        <AppButton
          label={actionLabel}
          onPress={onAction}
          variant="primary"
          size="sm"
          style={styles.action}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.s24,
    paddingVertical: spacing.s32
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: radius.full,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.s16
  },
  title: {
    marginBottom: spacing.s8
  },
  description: {
    maxWidth: 280
  },
  action: {
    marginTop: spacing.s20
  }
});
