import React from 'react';
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors, radius, shadows, sizes } from '../../theme';
import { AppText } from './AppText';

export type AppIconButtonVariant = 'surface' | 'subtle' | 'primary' | 'ghost';

export interface AppIconButtonProps {
  icon: React.ReactNode;
  onPress: () => void;
  accessibilityLabel: string;
  variant?: AppIconButtonVariant;
  size?: number;
  disabled?: boolean;
  badgeCount?: number;
  style?: StyleProp<ViewStyle>;
}

export const AppIconButton: React.FC<AppIconButtonProps> = ({
  icon,
  onPress,
  accessibilityLabel,
  variant = 'surface',
  size = sizes.iconTouchTarget,
  disabled = false,
  badgeCount,
  style
}) => {
  const resolvedSize = Math.max(sizes.iconTouchTarget, size);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        {
          width: resolvedSize,
          height: resolvedSize,
          borderRadius: radius.full
        },
        styles[`variant_${variant}`],
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
        style
      ]}
    >
      {icon}
      {badgeCount !== undefined && badgeCount > 0 ? (
        <View style={styles.badge}>
          <AppText variant="caption" color="onAccent" style={styles.badgeText}>
            {badgeCount > 99 ? '99+' : badgeCount}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative'
  },
  variant_surface: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.xs
  },
  variant_subtle: {
    backgroundColor: colors.surfaceAlt
  },
  variant_primary: {
    backgroundColor: colors.primary,
    ...shadows.xs
  },
  variant_ghost: {
    backgroundColor: 'transparent'
  },
  disabled: {
    opacity: 0.45
  },
  pressed: {
    transform: [{ scale: 0.94 }],
    opacity: 0.85
  },
  badge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 18,
    height: 18,
    borderRadius: radius.full,
    backgroundColor: colors.accent,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.surface
  },
  badgeText: {
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '700'
  }
});
