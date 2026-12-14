import React, { useState } from 'react';
import {
  StyleProp,
  StyleSheet,
  TextInput,
  TextInputProps,
  View,
  ViewStyle
} from 'react-native';
import { colors, radius, sizes, spacing, typography } from '../../theme';
import { AppText } from './AppText';

export interface AppInputProps extends TextInputProps {
  label?: string;
  error?: string | null;
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  inputWrapperStyle?: StyleProp<ViewStyle>;
  labelColor?: keyof typeof colors | string;
}

export const AppInput: React.FC<AppInputProps> = ({
  label,
  error,
  helperText,
  leftIcon,
  rightIcon,
  containerStyle,
  inputWrapperStyle,
  labelColor = 'textPrimary',
  style,
  onFocus,
  onBlur,
  ...props
}) => {
  const [focused, setFocused] = useState(false);

  return (
    <View style={[styles.container, containerStyle]}>
      {label ? (
        <AppText variant="label" color={labelColor} style={styles.label}>
          {label}
        </AppText>
      ) : null}

      <View
        style={[
          styles.wrapper,
          focused && styles.wrapperFocused,
          Boolean(error) && styles.wrapperError,
          props.editable === false && styles.wrapperDisabled,
          inputWrapperStyle
        ]}
      >
        {leftIcon ? <View style={styles.leftIcon}>{leftIcon}</View> : null}
        <TextInput
          {...props}
          accessibilityLabel={props.accessibilityLabel || label}
          accessibilityHint={error || helperText || undefined}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          placeholderTextColor={props.placeholderTextColor || colors.textMuted}
          style={[styles.input, style]}
        />
        {rightIcon ? <View style={styles.rightIcon}>{rightIcon}</View> : null}
      </View>

      {error ? (
        <AppText accessibilityRole="alert" variant="caption" color="danger" style={styles.feedback}>
          {error}
        </AppText>
      ) : helperText ? (
        <AppText variant="caption" color="textSecondary" style={styles.feedback}>
          {helperText}
        </AppText>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.s16
  },
  label: {
    marginBottom: spacing.s8
  },
  wrapper: {
    minHeight: sizes.inputHeight,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.s16,
    flexDirection: 'row',
    alignItems: 'center'
  },
  wrapperFocused: {
    borderColor: colors.primaryLight
  },
  wrapperError: {
    borderColor: colors.danger
  },
  wrapperDisabled: {
    backgroundColor: colors.surfaceAlt,
    opacity: 0.7
  },
  leftIcon: {
    marginRight: spacing.s12,
    alignItems: 'center',
    justifyContent: 'center'
  },
  rightIcon: {
    marginLeft: spacing.s12,
    alignItems: 'center',
    justifyContent: 'center'
  },
  input: {
    flex: 1,
    minHeight: sizes.inputHeight - 4,
    color: colors.textPrimary,
    ...typography.body,
    paddingVertical: spacing.s8
  },
  feedback: {
    marginTop: spacing.s4
  }
});
