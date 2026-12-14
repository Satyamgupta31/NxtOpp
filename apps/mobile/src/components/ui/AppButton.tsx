import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle
} from 'react-native';
import { colors, radius, shadows, sizes, spacing } from '../../theme';
import { AppText } from './AppText';

export type AppButtonVariant = 'primary' | 'accent' | 'secondary' | 'outline' | 'ghost' | 'text';
export type AppButtonSize = 'sm' | 'md' | 'lg';

export interface AppButtonProps {
  label: string;
  onPress: () => void;
  variant?: AppButtonVariant;
  size?: AppButtonSize;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export const AppButton: React.FC<AppButtonProps> = ({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  accessibilityLabel,
  style
}) => {
  const isDisabled = disabled || loading;
  const resolvedVariant = variant === 'text' ? 'ghost' : variant;
  const spinnerColor =
    resolvedVariant === 'primary' ? colors.onPrimary : colors.textPrimary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        styles[`size_${size}`],
        styles[`variant_${resolvedVariant}`],
        fullWidth && styles.fullWidth,
        isDisabled && styles.disabled,
        pressed && !isDisabled && styles.pressed,
        style
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={spinnerColor} />
      ) : (
        <View style={styles.content}>
          {leftIcon ? <View style={styles.iconSlot}>{leftIcon}</View> : null}
          <AppText
            variant="button"
            color={
              resolvedVariant === 'primary'
                ? 'onPrimary'
                : resolvedVariant === 'outline' || resolvedVariant === 'ghost'
                  ? 'primary'
                  : 'textPrimary'
            }
            numberOfLines={1}
          >
            {label}
          </AppText>
          {rightIcon ? <View style={styles.iconSlot}>{rightIcon}</View> : null}
        </View>
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.md,
    paddingHorizontal: spacing.s20,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row'
  },
  fullWidth: {
    width: '100%'
  },
  size_sm: {
    minHeight: 44,
    paddingHorizontal: spacing.s16,
    borderRadius: radius.sm
  },
  size_md: {
    minHeight: sizes.buttonHeight,
    paddingHorizontal: spacing.s20
  },
  size_lg: {
    minHeight: 56,
    paddingHorizontal: spacing.s24
  },
  variant_primary: {
    backgroundColor: colors.primary,
    ...shadows.xs
  },
  variant_accent: {
    backgroundColor: colors.accent,
    ...shadows.xs
  },
  variant_secondary: {
    backgroundColor: colors.secondary
  },
  variant_outline: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.borderStrong
  },
  variant_ghost: {
    backgroundColor: 'transparent',
    paddingHorizontal: spacing.s12
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s8
  },
  iconSlot: {
    alignItems: 'center',
    justifyContent: 'center'
  },
  disabled: {
    opacity: 0.5
  },
  pressed: {
    transform: [{ scale: 0.985 }],
    opacity: 0.92
  }
});
