import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '../theme/colors';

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
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 6
  },
  badgeSm: {
    paddingHorizontal: 8,
    paddingVertical: 3
  },
  badgeMd: {
    paddingHorizontal: 10,
    paddingVertical: 4
  },
  icon: {
    color: '#059669',
    fontSize: 12,
    fontWeight: '700',
    marginRight: 4
  },
  text: {
    color: '#047857',
    fontWeight: '600'
  },
  textSm: {
    fontSize: 11
  },
  textMd: {
    fontSize: 12
  }
});

