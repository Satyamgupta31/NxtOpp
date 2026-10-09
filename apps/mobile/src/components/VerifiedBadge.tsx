import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, radii, spacing, typography } from '../theme/colors';

interface VerifiedBadgeProps {
  ambassadorName?: string;
  size?: 'sm' | 'md';
}

export const VerifiedBadge: React.FC<VerifiedBadgeProps> = ({ ambassadorName, size = 'sm' }) => {
  return (
    <View style={[styles.badge, size === 'md' ? styles.badgeMd : styles.badgeSm]}>
      <Text style={styles.icon}>✓</Text>
      <Text style={[styles.text, size === 'md' ? styles.textMd : styles.textSm]}>
        Verified{ambassadorName ? ` by ${ambassadorName}` : ''}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.successSurface,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: radii.sm
  },
  badgeSm: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3
  },
  badgeMd: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4
  },
  icon: {
    color: '#059669',
    ...typography.badge,
    fontSize: 12,
    fontWeight: '700',
    marginRight: 4
  },
  text: {
    color: '#047857',
    fontWeight: '700'
  },
  textSm: {
    fontSize: 11
  },
  textMd: {
    fontSize: 12
  }
});

