import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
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
  Compass,
  Eye,
  EyeOff,
  Lock,
  Mail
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
import { MobileApi } from '../services/api';
import { signInWithGoogle } from '../auth/google-signin';

interface LoginScreenProps {
  onRegister: () => void;
  onForgotPassword: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onRegister,
  onForgotPassword
}) => {
  const { login, googleLogin, error, clearError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [providerLoading, setProviderLoading] = useState<'google' | 'orcid' | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [providerError, setProviderError] = useState<string | null>(null);

  const isBusy = submitting || providerLoading !== null;

  const submit = async () => {
    if (isBusy) return;

    const normalizedEmail = email.trim().toLowerCase();
    setEmailError(null);
    setPasswordError(null);
    setProviderError(null);
    clearError();

    if (!normalizedEmail && !password) {
      setEmailError('Enter your email address.');
      setPasswordError('Enter your password.');
      return;
    }
    if (!normalizedEmail) {
      setEmailError('Enter your email address.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      setEmailError('Enter a valid email address.');
      return;
    }
    if (!password) {
      setPasswordError('Enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      await login(normalizedEmail, password);
    } finally {
      setSubmitting(false);
    }
  };

  const startProviderLogin = async (provider: 'google' | 'orcid') => {
    if (isBusy) return;

    setProviderError(null);
    clearError();
    setProviderLoading(provider);

    try {
      if (provider === 'google') {
        const idToken = await signInWithGoogle();
        await googleLogin(idToken);
        return;
      }

      const response = await MobileApi.startOAuthLogin(provider);
      if (!response.success || !response.data?.authorizationUrl) {
        setProviderError(
          response.error?.message || 'ORCID sign-in is not configured yet.'
        );
        return;
      }
      await Linking.openURL(response.data.authorizationUrl);
    } catch (err: any) {
      setProviderError(
        err?.message ||
          (provider === 'google' ? 'Google sign-in failed.' : 'ORCID sign-in failed.')
      );
    } finally {
      setProviderLoading(null);
    }
  };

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
              Welcome back
            </AppText>
            <AppText variant="body" color="textSecondary" style={styles.subtitle}>
              Sign in to continue discovering verified academic and career opportunities.
            </AppText>
          </View>

          {/* Login Form Card */}
          <AppCard variant="elevated" padding="lg" style={styles.formCard}>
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
                if (emailError) setEmailError(null);
                if (error) clearError();
              }}
              error={emailError}
              accessibilityLabel="Email address"
            />

            <AppInput
              label="Password"
              placeholder="Enter your password"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="password"
              textContentType="password"
              returnKeyType="done"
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
                if (passwordError) setPasswordError(null);
                if (error) clearError();
              }}
              onSubmitEditing={submit}
              error={passwordError}
              containerStyle={styles.passwordInputContainer}
              accessibilityLabel="Password"
            />

            {/* Forgot Password */}
            <View style={styles.forgotRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Forgot password"
                onPress={onForgotPassword}
                disabled={isBusy}
                style={({ pressed }) => [
                  styles.forgotBtn,
                  pressed && styles.linkPressed
                ]}
              >
                <AppText variant="label" color="primary">
                  Forgot password?
                </AppText>
              </Pressable>
            </View>

            {/* Auth Error Banner */}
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

            {/* Primary CTA */}
            <AppButton
              label={submitting ? 'Signing In...' : 'Sign In'}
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
              accessibilityLabel="Sign in to your account"
            />

            <AppDivider label="or continue with" verticalSpacing={spacing.s20} />

            {/* Existing OAuth Providers */}
            <View style={styles.providerStack}>
              <AppButton
                label="Continue with Google"
                variant="outline"
                size="md"
                fullWidth
                loading={providerLoading === 'google'}
                disabled={isBusy}
                onPress={() => startProviderLogin('google')}
                accessibilityLabel="Continue with Google"
              />
              <AppButton
                label="Continue with ORCID"
                variant="outline"
                size="md"
                fullWidth
                loading={providerLoading === 'orcid'}
                disabled={isBusy}
                onPress={() => startProviderLogin('orcid')}
                accessibilityLabel="Continue with ORCID"
              />
            </View>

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

          {/* Registration Footer Link */}
          <View style={styles.registerRow}>
            <AppText variant="bodySmall" color="textSecondary">
              New to NxtOpp?
            </AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Create an account"
              onPress={onRegister}
              disabled={isBusy}
              style={({ pressed }) => [
                styles.registerBtn,
                pressed && styles.linkPressed
              ]}
            >
              <AppText variant="label" color="primary">
                Create an account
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
    marginBottom: spacing.s4
  },
  eyeToggleBtn: {
    minWidth: sizes.minTouchTarget,
    minHeight: sizes.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -spacing.s8
  },
  forgotRow: {
    alignItems: 'flex-end',
    marginBottom: spacing.s12
  },
  forgotBtn: {
    minHeight: sizes.minTouchTarget,
    paddingHorizontal: spacing.s8,
    justifyContent: 'center',
    borderRadius: radius.sm
  },
  linkPressed: {
    opacity: 0.7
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
  providerStack: {
    gap: spacing.s12
  },
  registerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s4
  },
  registerBtn: {
    minHeight: sizes.minTouchTarget,
    paddingHorizontal: spacing.s8,
    justifyContent: 'center',
    borderRadius: radius.sm
  }
});
