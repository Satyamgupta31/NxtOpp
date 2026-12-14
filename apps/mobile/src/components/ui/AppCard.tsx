import React from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle
} from 'react-native';
import { colors, radius, ShadowLevel, shadows, spacing } from '../../theme';

export type AppCardVariant = 'elevated' | 'outlined' | 'flat' | 'tinted';
export type AppCardPadding = 'none' | 'sm' | 'md' | 'lg';

export interface AppCardProps {
  children: React.ReactNode;
  variant?: AppCardVariant;
  padding?: AppCardPadding;
  shadow?: ShadowLevel;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export const AppCard: React.FC<AppCardProps> = ({
  children,
  variant = 'elevated',
  padding = 'md',
  shadow,
  onPress,
  disabled = false,
  accessibilityLabel,
  style
}) => {
  const resolvedShadow =
    shadow ?? (variant === 'elevated' ? 'sm' : 'none');

  const cardStyles = [
    styles.base,
    styles[`padding_${padding}`],
    styles[`variant_${variant}`],
    shadows[resolvedShadow],
    style
  ];

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          ...cardStyles,
          pressed && !disabled && styles.pressed
        ]}
      >
        {children}
      </Pressable>
    );
  }

  return <View style={cardStyles}>{children}</View>;
};

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.lg,
    overflow: 'hidden'
  },
  variant_elevated: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border
  },
  variant_outlined: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong
  },
  variant_flat: {
    backgroundColor: colors.surface
  },
  variant_tinted: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border
  },
  padding_none: {
    padding: 0
  },
  padding_sm: {
    padding: spacing.s12
  },
  padding_md: {
    padding: spacing.s16
  },
  padding_lg: {
    padding: spacing.s20
  },
  pressed: {
    transform: [{ scale: 0.99 }],
    opacity: 0.95
  }
});
