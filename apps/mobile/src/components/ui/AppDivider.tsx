import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors, spacing } from '../../theme';
import { AppText } from './AppText';

export interface AppDividerProps {
  orientation?: 'horizontal' | 'vertical';
  verticalSpacing?: number;
  label?: string;
  style?: StyleProp<ViewStyle>;
}

export const AppDivider: React.FC<AppDividerProps> = ({
  orientation = 'horizontal',
  verticalSpacing = spacing.s12,
  label,
  style
}) => {
  if (orientation === 'vertical') {
    return <View style={[styles.vertical, style]} />;
  }

  if (label) {
    return (
      <View style={[styles.labelRow, { marginVertical: verticalSpacing }, style]}>
        <View style={styles.line} />
        <AppText variant="caption" color="textMuted" style={styles.label}>
          {label}
        </AppText>
        <View style={styles.line} />
      </View>
    );
  }

  return <View style={[styles.horizontal, { marginVertical: verticalSpacing }, style]} />;
};

const styles = StyleSheet.create({
  horizontal: {
    height: 1,
    width: '100%',
    backgroundColor: colors.border
  },
  vertical: {
    width: 1,
    height: '100%',
    backgroundColor: colors.border
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s12
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border
  },
  label: {
    textTransform: 'uppercase',
    letterSpacing: 0.6
  }
});
