import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  View
} from 'react-native';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  Compass,
  Eye,
  EyeOff,
  KeyRound,
  Lock
} from 'lucide-react-native';
import { useAuth } from '../auth/AuthContext';
import {
  AppBadge,
  AppButton,
  AppCard,
  AppText
} from '../components/ui';
import { AppInput } from '../components/ui/AppInput';
import { colors, radius, sizes, spacing } from '../theme';

interface ResetPasswordScreenProps {
  challengeId: string;
  onDone: () => void;
}

export const ResetPasswordScreen: React.FC<ResetPasswordScreenProps> = ({
  challengeId,
  onDone
}) => {
  const { resetPassword, error, clearError } = useAuth();
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    code?: string;
    password?: string;
    confirmation?: string;
  }>({});

  const hasMinLength = password.length >= 8;
  const hasUppercase = /[A-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);

  const clearFieldError = (field: keyof typeof fieldErrors) => {
    if (error) clearError();
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const submit = async () => {
    if (submitting) return;

    const nextErrors: typeof fieldErrors = {};
    if (!/^\d{6}$/.test(code)) {
      nextErrors.code = 'Enter the six-digit code.';
    }
    if (!hasMinLength || !hasUppercase || !hasNumber) {
      nextErrors.password =
        'Password must be 8+ characters with an uppercase letter and number.';
    }
    if (password !== confirmation) {
      nextErrors.confirmation = 'Passwords do not match.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    clearError();
    setSubmitting(true);

    try {
      const ok = await resetPassword(challengeId, code, password, confirmation);
      if (ok) {
        setResetSuccess(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const liveMismatchError =
    confirmation.length > 0 && password !== confirmation
      ? 'Passwords do not match.'
      : undefined;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboard}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Brand Identity */}
          <View style={styles.brandRow}>
            <View style={styles.brandMark}>
              <Compass size={20} color={colors.primary} strokeWidth={2.2} />
            </View>
            <View style={styles.brandWordmark}>
              <AppText variant="h3" color="textPrimary">
                Nxt
                <AppText variant="h3" color="primary">
                  Opp
                </AppText>
              </AppText>
            </View>
            <AppBadge label="Reset Password" variant="secondary" size="sm" />
          </View>

          {resetSuccess ? (
            <AppCard variant="elevated" padding="lg" style={styles.successCard}>
              <View style={styles.successIconRing}>
                <CheckCircle2 size={30} color={colors.success} strokeWidth={2.2} />
              </View>
              <AppText variant="h2" color="textPrimary" style={styles.successTitle}>
                Password updated
              </AppText>
              <AppText variant="body" color="textSecondary" style={styles.successBody}>
                Your password has been reset. You can now sign in with your new password.
              </AppText>
              <AppButton
                label="Back to Sign In"
                variant="primary"
                size="lg"
                fullWidth
                onPress={onDone}
                rightIcon={<ArrowRight size={18} color={colors.onPrimary} strokeWidth={2.2} />}
                accessibilityLabel="Back to sign in"
              />
            </AppCard>
          ) : (
            <>
              {/* Editorial Introduction */}
              <View style={styles.introBlock}>
                <AppText variant="display" color="textPrimary">
                  Create a new password
                </AppText>
                <AppText variant="body" color="textSecondary" style={styles.subtitle}>
                  Enter the six-digit code from your email and choose a new password.
                </AppText>
              </View>

              {/* Reset Card */}
              <AppCard variant="elevated" padding="lg" style={styles.card}>
                <AppInput
                  label="Reset Code"
                  placeholder="000000"
                  keyboardType="number-pad"
                  maxLength={6}
                  autoComplete="one-time-code"
                  textContentType="oneTimeCode"
                  returnKeyType="next"
                  leftIcon={<KeyRound size={17} color={colors.textMuted} strokeWidth={2} />}
                  value={code}
                  onChangeText={(text) => {
                    setCode(text.replace(/[^0-9]/g, ''));
                    clearFieldError('code');
                  }}
                  error={fieldErrors.code}
                  accessibilityLabel="Six digit reset code"
                />

                <AppInput
                  label="New Password"
                  placeholder="Create a strong password"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="new-password"
                  textContentType="newPassword"
                  returnKeyType="next"
                  leftIcon={<Lock size={17} color={colors.textMuted} strokeWidth={2} />}
                  rightIcon={
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                      accessibilityState={{ selected: showPassword }}
                      onPress={() => setShowPassword((prev) => !prev)}
                      style={styles.eyeToggleBtn}
                      hitSlop={8}
                    >
                      {showPassword ? (
                        <EyeOff size={18} color={colors.textSecondary} strokeWidth={2} />
                      ) : (
                        <Eye size={18} color={colors.textSecondary} strokeWidth={2} />
                      )}
                    </Pressable>
                  }
                  value={password}
                  onChangeText={(text) => {
                    setPassword(text);
                    clearFieldError('password');
                    if (fieldErrors.confirmation) clearFieldError('confirmation');
                  }}
                  error={fieldErrors.password}
                  containerStyle={styles.passwordInputContainer}
                  accessibilityLabel="New password"
                />

                {/* Password Requirements Checklist */}
                <View style={styles.rulesList}>
                  <View style={styles.ruleRow}>
                    {hasMinLength ? (
                      <CheckCircle2 size={13} color={colors.success} strokeWidth={2.2} />
                    ) : (
                      <Circle size={13} color={colors.textMuted} strokeWidth={2} />
                    )}
                    <AppText
                      variant="caption"
                      color={hasMinLength ? 'success' : 'textSecondary'}
                    >
                      At least 8 characters
                    </AppText>
                  </View>
                  <View style={styles.ruleRow}>
                    {hasUppercase ? (
                      <CheckCircle2 size={13} color={colors.success} strokeWidth={2.2} />
                    ) : (
                      <Circle size={13} color={colors.textMuted} strokeWidth={2} />
                    )}
                    <AppText
                      variant="caption"
                      color={hasUppercase ? 'success' : 'textSecondary'}
                    >
                      One uppercase letter
                    </AppText>
                  </View>
                  <View style={styles.ruleRow}>
                    {hasNumber ? (
                      <CheckCircle2 size={13} color={colors.success} strokeWidth={2.2} />
                    ) : (
                      <Circle size={13} color={colors.textMuted} strokeWidth={2} />
                    )}
                    <AppText
                      variant="caption"
                      color={hasNumber ? 'success' : 'textSecondary'}
                    >
                      One number
                    </AppText>
                  </View>
                </View>

                <AppInput
                  label="Confirm Password"
                  placeholder="Repeat your new password"
                  secureTextEntry={!showConfirmation}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="new-password"
                  textContentType="newPassword"
                  returnKeyType="done"
                  leftIcon={<Lock size={17} color={colors.textMuted} strokeWidth={2} />}
                  rightIcon={
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        showConfirmation ? 'Hide confirm password' : 'Show confirm password'
                      }
                      accessibilityState={{ selected: showConfirmation }}
                      onPress={() => setShowConfirmation((prev) => !prev)}
                      style={styles.eyeToggleBtn}
                      hitSlop={8}
                    >
                      {showConfirmation ? (
                        <EyeOff size={18} color={colors.textSecondary} strokeWidth={2} />
                      ) : (
                        <Eye size={18} color={colors.textSecondary} strokeWidth={2} />
                      )}
                    </Pressable>
                  }
                  value={confirmation}
                  onChangeText={(text) => {
                    setConfirmation(text);
                    clearFieldError('confirmation');
                  }}
                  onSubmitEditing={submit}
                  error={fieldErrors.confirmation || liveMismatchError}
                  accessibilityLabel="Confirm new password"
                />

                {/* API / Challenge Error Banner */}
                {error ? (
                  <AppCard variant="outlined" padding="sm" style={styles.errorBanner}>
                    <View style={styles.bannerRow} accessibilityRole="alert">
                      <AlertCircle size={16} color={colors.danger} strokeWidth={2} />
                      <AppText variant="bodySmall" color="danger" style={styles.bannerText}>
                        {error}
                      </AppText>
                    </View>
                  </AppCard>
                ) : null}

                <AppButton
                  label={submitting ? 'Resetting Password...' : 'Reset Password'}
                  variant="primary"
                  size="lg"
                  fullWidth
                  loading={submitting}
                  disabled={submitting}
                  onPress={submit}
                  rightIcon={
                    !submitting ? (
                      <ArrowRight size={18} color={colors.onPrimary} strokeWidth={2.2} />
                    ) : undefined
                  }
                  accessibilityLabel="Reset password"
                />
              </AppCard>

              {/* Back to Sign In */}
              <View style={styles.backRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Back to sign in"
                  onPress={onDone}
                  disabled={submitting}
                  style={({ pressed }) => [
                    styles.backBtn,
                    pressed && styles.backBtnPressed
                  ]}
                >
                  <ArrowLeft size={16} color={colors.primary} strokeWidth={2.2} />
                  <AppText variant="label" color="primary">
                    Back to Sign In
                  </AppText>
                </Pressable>
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background
  },
  keyboard: {
    flex: 1
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.s20,
    paddingVertical: spacing.s24
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s8,
    marginBottom: spacing.s20
  },
  brandMark: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center'
  },
  brandWordmark: {
    flex: 1
  },
  introBlock: {
    marginBottom: spacing.s20
  },
  subtitle: {
    marginTop: spacing.s8
  },
  card: {
    marginBottom: spacing.s16
  },
  passwordInputContainer: {
    marginBottom: spacing.s8
  },
  eyeToggleBtn: {
    minWidth: sizes.minTouchTarget,
    minHeight: sizes.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -spacing.s8
  },
  rulesList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s12,
    marginBottom: spacing.s16
  },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s4
  },
  errorBanner: {
    backgroundColor: colors.dangerSurface,
    borderColor: colors.danger,
    marginBottom: spacing.s12
  },
  bannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s8
  },
  bannerText: {
    flex: 1
  },
  backRow: {
    alignItems: 'center'
  },
  backBtn: {
    minHeight: sizes.minTouchTarget,
    paddingHorizontal: spacing.s16,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s8
  },
  backBtnPressed: {
    opacity: 0.7
  },
  successCard: {
    alignItems: 'center'
  },
  successIconRing: {
    width: 60,
    height: 60,
    borderRadius: radius.pill,
    backgroundColor: colors.successSurface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.s16
  },
  successTitle: {
    textAlign: 'center',
    marginBottom: spacing.s8
  },
  successBody: {
    textAlign: 'center',
    marginBottom: spacing.s20
  }
});
