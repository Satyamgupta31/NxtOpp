import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle
} from 'react-native';
import { colors, controls, radii, spacing, typography } from '../theme/colors';

interface AppButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'text';
  loading?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export const AppButton: React.FC<AppButtonProps> = ({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  accessibilityLabel,
  style
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel || label}
    accessibilityState={{ disabled: disabled || loading, busy: loading }}
    disabled={disabled || loading}
    onPress={onPress}
    style={({ pressed }) => [
      styles.button,
      styles[`button_${variant}`],
      (disabled || loading) && styles.buttonDisabled,
      pressed && !disabled && !loading && styles.buttonPressed,
      style
    ]}
  >
    {loading ? <ActivityIndicator color={variant === 'primary' ? colors.navyDark : colors.teal} /> : (
      <Text style={[styles.buttonText, styles[`buttonText_${variant}`]]}>{label}</Text>
    )}
  </Pressable>
);

interface AppTextFieldProps extends TextInputProps {
  label: string;
  error?: string | null;
}

export const AppTextField: React.FC<AppTextFieldProps> = ({ label, error, style, ...props }) => (
  <AppTextFieldContent label={label} error={error} style={style} props={props} />
);

const AppTextFieldContent: React.FC<{ label: string; error?: string | null; style?: StyleProp<any>; props: TextInputProps }> = ({ label, error, style, props }) => {
  const [focused, setFocused] = useState(false);
  return <View style={styles.field}>
    <Text style={styles.fieldLabel}>{label}</Text>
    <TextInput
      {...props}
      accessibilityLabel={props.accessibilityLabel || label}
      accessibilityHint={error || undefined}
      onFocus={(event) => {
        setFocused(true);
        props.onFocus?.(event);
      }}
      onBlur={(event) => {
        setFocused(false);
        props.onBlur?.(event);
      }}
      style={[styles.input, focused ? styles.inputFocused : undefined, error ? styles.inputError : undefined, style]}
      placeholderTextColor={props.placeholderTextColor || colors.textMuted}
    />
    {error ? <Text accessibilityRole="alert" style={styles.fieldError}>{error}</Text> : null}
  </View>
};

interface SectionHeadingProps {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const SectionHeading: React.FC<SectionHeadingProps> = ({ title, actionLabel, onAction }) => (
  <View style={styles.sectionHeading}>
    <Text style={styles.sectionTitle}>{title}</Text>
    {actionLabel && onAction ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={actionLabel}
        hitSlop={spacing.sm}
        onPress={onAction}
        style={({ pressed }) => [styles.textAction, pressed && styles.textActionPressed]}
      >
        <Text style={styles.textActionLabel}>{actionLabel}</Text>
      </Pressable>
    ) : null}
  </View>
);

export const LoadingState: React.FC<{ label?: string }> = ({ label = 'Loading' }) => (
  <View accessibilityRole="progressbar" accessibilityLabel={label} style={styles.loadingState}>
    <ActivityIndicator size="large" color={colors.teal} />
    <Text style={styles.loadingLabel}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  button: {
    minHeight: controls.buttonHeight,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center'
  },
  button_primary: { backgroundColor: colors.teal },
  button_secondary: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong },
  button_text: { backgroundColor: 'transparent', paddingHorizontal: spacing.sm },
  buttonText: { ...typography.label, textAlign: 'center' },
  buttonText_primary: { color: colors.navyDark },
  buttonText_secondary: { color: colors.navy },
  buttonText_text: { color: colors.teal },
  buttonDisabled: { opacity: 0.55 },
  buttonPressed: { transform: [{ scale: 0.98 }], opacity: 0.9 },
  field: { marginBottom: spacing.md },
  fieldLabel: { ...typography.label, color: colors.textOnNavy, marginBottom: spacing.sm },
  input: {
    height: controls.inputHeight,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    color: colors.textPrimary,
    fontSize: 15
  },
  inputError: { borderColor: colors.danger, borderWidth: 2 },
  inputFocused: { borderColor: colors.focus, borderWidth: 2 },
  fieldError: { ...typography.helper, color: '#FCA5A5', marginTop: spacing.xs },
  sectionHeading: {
    minHeight: controls.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm
  },
  sectionTitle: { ...typography.sectionTitle, color: colors.textPrimary },
  textAction: { minHeight: controls.minTouchTarget, justifyContent: 'center', paddingHorizontal: spacing.xs },
  textActionPressed: { opacity: 0.65 },
  textActionLabel: { ...typography.helper, color: colors.teal, fontWeight: '700' },
  loadingState: { padding: spacing.xl, alignItems: 'center', justifyContent: 'center' },
  loadingLabel: { ...typography.helper, color: colors.slate, marginTop: spacing.sm }
});
