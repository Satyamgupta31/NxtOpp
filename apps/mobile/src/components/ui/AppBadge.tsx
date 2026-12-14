import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors, radius, spacing } from '../../theme';
import { AppText } from './AppText';

export type AppBadgeVariant =
  | 'neutral'
  | 'primary'
  | 'secondary'
  | 'accent'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info';

export type AppBadgeSize = 'sm' | 'md';

export interface AppBadgeProps {
  label: string;
  variant?: AppBadgeVariant;
  size?: AppBadgeSize;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

const textColors: Record<AppBadgeVariant, keyof typeof colors> = {
  neutral: 'textSecondary',
  primary: 'onPrimary',
  secondary: 'onSecondary',
  accent: 'onAccent',
  success: 'success',
  warning: 'warning',
  danger: 'danger',
  info: 'info'
};

export const AppBadge: React.FC<AppBadgeProps> = ({
  label,
  variant = 'neutral',
  size = 'sm',
  icon,
  style
}) => {
  return (
    <View style={[styles.base, styles[`size_${size}`], styles[`variant_${variant}`], style]}>
      {icon ? <View style={styles.icon}>{icon}</View> : null}
      <AppText
        variant={size === 'sm' ? 'caption' : 'label'}
        color={textColors[variant]}
        numberOfLines={1}
        style={styles.text}
      >
        {label}
      </AppText>
    </View>
  );
};

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: radius.xs
  },
  size_sm: {
    paddingHorizontal: spacing.s8,
    paddingVertical: 3
  },
  size_md: {
    paddingHorizontal: spacing.s12,
    paddingVertical: 5,
    borderRadius: radius.sm
  },
  variant_neutral: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border
  },
  variant_primary: {
    backgroundColor: colors.primary
  },
  variant_secondary: {
    backgroundColor: colors.secondary
  },
  variant_accent: {
    backgroundColor: colors.accent
  },
  variant_success: {
    backgroundColor: colors.successSurface
  },
  variant_warning: {
    backgroundColor: colors.warningSurface
  },
  variant_danger: {
    backgroundColor: colors.dangerSurface
  },
  variant_info: {
    backgroundColor: colors.infoSurface
  },
  icon: {
    marginRight: spacing.s4
  },
  text: {
    flexShrink: 1
  }
});
