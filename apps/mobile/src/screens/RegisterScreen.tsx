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
  ArrowRight,
  CheckCircle2,
  Circle,
  Compass,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  User
} from 'lucide-react-native';
import { useAuth } from '../auth/AuthContext';
import {
  AppBadge,
  AppButton,
  AppCard,
  AppDivider,
  AppText
} from '../components/ui';
import { AppInput } from '../components/ui/AppInput';
import { colors, radius, sizes, spacing } from '../theme';
import { signInWithGoogle } from '../auth/google-signin';

interface RegisterScreenProps {
  onLogin: () => void;
  onRegistered: (challengeId?: string) => void;
}

export const RegisterScreen: React.FC<RegisterScreenProps> = ({
  onLogin,
  onRegistered
}) => {
  const { register, googleLogin, error, clearError } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
    confirmation?: string;
  }>({});
  const [providerError, setProviderError] = useState<string | null>(null);

  const isBusy = submitting || googleLoading;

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
    if (isBusy) return;

    const normalizedEmail = email.trim().toLowerCase();
    const nextErrors: typeof fieldErrors = {};

    if (name.trim().length < 2) {
      nextErrors.name = 'Enter your name.';
    }
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      nextErrors.email = 'Enter a valid email address.';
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
    setProviderError(null);
    clearError();
    setSubmitting(true);

    try {
      const result = await register(
        name.trim(),
        normalizedEmail,
        password,
        confirmation
      );
      if (result.ok && result.challengeId) {
        onRegistered(result.challengeId);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const continueWithGoogle = async () => {
    if (isBusy) return;

    setProviderError(null);
    clearError();
    setGoogleLoading(true);
    try {
      const idToken = await signInWithGoogle();
      await googleLogin(idToken);
    } catch (err: any) {
      setProviderError(err?.message || 'Google sign-in failed.');
    } finally {
      setGoogleLoading(false);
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
            <AppBadge label="Student Discovery" variant="secondary" size="sm" />
          </View>

          {/* Editorial Introduction */}
          <View style={styles.introBlock}>
            <AppText variant="display" color="textPrimary">
              Create your account
            </AppText>
            <AppText variant="body" color="textSecondary" style={styles.subtitle}>
              Join students discovering and sharing verified opportunities.
            </AppText>
          </View>

          {/* Registration Form Card */}
          <AppCard variant="elevated" padding="lg" style={styles.formCard}>
            <AppInput
              label="Full Name"
              placeholder="Your full name"
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              returnKeyType="next"
              leftIcon={<User size={17} color={colors.textMuted} strokeWidth={2} />}
              value={name}
              onChangeText={(text) => {
                setName(text);
                clearFieldError('name');
              }}
              error={fieldErrors.name}
              accessibilityLabel="Full name"
            />

            <AppInput
              label="Email Address"
              placeholder="you@university.edu"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              keyboardType="email-address"
              returnKeyType="next"
              leftIcon={<Mail size={17} color={colors.textMuted} strokeWidth={2} />}
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                clearFieldError('email');
              }}
              error={fieldErrors.email}
              accessibilityLabel="Email address"
            />

            <AppInput
              label="Password"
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
              accessibilityLabel="Password"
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
              placeholder="Repeat your password"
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
              accessibilityLabel="Confirm password"
            />

            {/* API / Auth Error Banner */}
            {error ? (
              <AppCard variant="outlined" padding="sm" style={styles.errorBanner}>
                <View style={styles.errorBannerRow} accessibilityRole="alert">
                  <AlertCircle size={16} color={colors.danger} strokeWidth={2} />
                  <AppText variant="bodySmall" color="danger" style={styles.errorBannerText}>
                    {error}
                  </AppText>
                </View>
              </AppCard>
            ) : null}

            {/* Verification Next Step Note */}
            <View style={styles.verificationNoteRow}>
              <ShieldCheck size={15} color={colors.primary} strokeWidth={2} />
              <AppText variant="caption" color="textSecondary" style={styles.verificationNoteText}>
                You will verify your email address with a code on the next step.
              </AppText>
            </View>

            {/* Primary CTA */}
            <AppButton
              label={submitting ? 'Creating Account...' : 'Create Account'}
              variant="primary"
              size="lg"
              fullWidth
              loading={submitting}
              disabled={isBusy}
              onPress={submit}
              rightIcon={
                !submitting ? (
                  <ArrowRight size={18} color={colors.onPrimary} strokeWidth={2.2} />
                ) : undefined
              }
              accessibilityLabel="Create your NxtOpp account"
            />

            <AppDivider label="or continue with" verticalSpacing={spacing.s20} />

            <AppButton
              label="Continue with Google"
              variant="outline"
              size="md"
              fullWidth
              loading={googleLoading}
              disabled={isBusy}
              onPress={continueWithGoogle}
              accessibilityLabel="Continue with Google"
            />

            {providerError ? (
              <AppCard variant="outlined" padding="sm" style={styles.providerErrorBanner}>
                <View style={styles.errorBannerRow} accessibilityRole="alert">
                  <AlertCircle size={16} color={colors.danger} strokeWidth={2} />
                  <AppText variant="caption" color="danger" style={styles.errorBannerText}>
                    {providerError}
                  </AppText>
                </View>
              </AppCard>
            ) : null}
          </AppCard>

          {/* Login Footer Link */}
          <View style={styles.loginRow}>
            <AppText variant="bodySmall" color="textSecondary">
              Already have an account?
            </AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Sign in to existing account"
              onPress={onLogin}
              disabled={isBusy}
              style={({ pressed }) => [
                styles.loginBtn,
                pressed && styles.linkPressed
              ]}
            >
              <AppText variant="label" color="primary">
                Sign in
              </AppText>
            </Pressable>
          </View>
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
  formCard: {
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
  providerErrorBanner: {
    backgroundColor: colors.dangerSurface,
    borderColor: colors.danger,
    marginTop: spacing.s12
  },
  errorBannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s8
  },
  errorBannerText: {
    flex: 1
  },
  verificationNoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s8,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.s12,
    marginBottom: spacing.s16
  },
  verificationNoteText: {
    flex: 1
  },
  loginRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s4
  },
  loginBtn: {
    minHeight: sizes.minTouchTarget,
    paddingHorizontal: spacing.s8,
    justifyContent: 'center',
    borderRadius: radius.sm
  },
  linkPressed: {
    opacity: 0.7
  }
});
