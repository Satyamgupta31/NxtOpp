import React from 'react';
import { StyleSheet, View } from 'react-native';
import { CheckCircle2 } from 'lucide-react-native';
import { colors, radius, spacing } from '../theme';
import { AppText } from './ui';

interface VerifiedBadgeProps {
  ambassadorName?: string;
  size?: 'sm' | 'md';
}

export const VerifiedBadge: React.FC<VerifiedBadgeProps> = ({ ambassadorName, size = 'sm' }) => {
  const iconSize = size === 'md' ? 14 : 12;

  return (
    <View style={[styles.badge, size === 'md' ? styles.badgeMd : styles.badgeSm]}>
      <CheckCircle2 size={iconSize} color={colors.success} strokeWidth={2.2} style={styles.icon} />
      <AppText
        variant={size === 'md' ? 'label' : 'caption'}
        color="success"
        numberOfLines={1}
        style={styles.text}
      >
        Verified{ambassadorName ? ` by ${ambassadorName}` : ''}
      </AppText>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.successSurface,
    borderRadius: radius.xs
  },
  badgeSm: {
    paddingHorizontal: spacing.s8,
    paddingVertical: 3
  },
  badgeMd: {
    paddingHorizontal: spacing.s12,
    paddingVertical: 4
  },
  icon: {
    marginRight: spacing.s4
  },
  text: {
    fontWeight: '700'
  }
});
