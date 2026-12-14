import React from 'react';
import { Image, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors, radius } from '../../theme';
import { AppText } from './AppText';

export type AppAvatarSize = 'sm' | 'md' | 'lg' | 'xl';
export type AppAvatarVariant = 'primary' | 'secondary' | 'accent';

export interface AppAvatarProps {
  name?: string | null;
  uri?: string | null;
  size?: AppAvatarSize;
  variant?: AppAvatarVariant;
  style?: StyleProp<ViewStyle>;
}

const sizeMap: Record<AppAvatarSize, number> = {
  sm: 32,
  md: 40,
  lg: 52,
  xl: 72
};

const fontSizeMap: Record<AppAvatarSize, number> = {
  sm: 12,
  md: 14,
  lg: 18,
  xl: 24
};

function getInitials(name?: string | null): string {
  if (!name || !name.trim()) return 'N';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const AppAvatar: React.FC<AppAvatarProps> = ({
  name,
  uri,
  size = 'md',
  variant = 'secondary',
  style
}) => {
  const dimension = sizeMap[size];

  if (uri) {
    return (
      <Image
        source={{ uri }}
        accessibilityLabel={name ? `${name} avatar` : 'User avatar'}
        style={[
          styles.image,
          { width: dimension, height: dimension, borderRadius: radius.full },
          style as any
        ]}
      />
    );
  }

  return (
    <View
      accessibilityLabel={name ? `${name} avatar` : 'User avatar'}
      style={[
        styles.container,
        styles[`variant_${variant}`],
        { width: dimension, height: dimension, borderRadius: radius.full },
        style
      ]}
    >
      <AppText
        variant="label"
        color={variant === 'primary' ? 'onPrimary' : 'textPrimary'}
        style={{ fontSize: fontSizeMap[size], lineHeight: fontSizeMap[size] + 4 }}
      >
        {getInitials(name)}
      </AppText>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border
  },
  image: {
    backgroundColor: colors.surfaceAlt
  },
  variant_primary: {
    backgroundColor: colors.primary,
    borderColor: colors.primaryDark
  },
  variant_secondary: {
    backgroundColor: colors.secondary
  },
  variant_accent: {
    backgroundColor: colors.accent
  }
});
