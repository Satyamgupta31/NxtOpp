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
  Compass,
  KeyRound,
  Mail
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

interface ForgotPasswordScreenProps {
  onBack: () => void;
  onSent: (challengeId: string) => void;
}

export const ForgotPasswordScreen: React.FC<ForgotPasswordScreenProps> = ({
  onBack,
  onSent
}) => {
  const { forgotPassword, error, clearError } = useAuth();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [genericSent, setGenericSent] = useState(false);

  const submit = async () => {
    if (submitting) return;

    const normalized = email.trim().toLowerCase();
    setGenericSent(false);

    if (!/^\S+@\S+\.\S+$/.test(normalized)) {
      setValidationError('Enter a valid email address.');
      return;
    }

    setValidationError(null);
    clearError();
    setSubmitting(true);

    try {
      const challengeId = await forgotPassword(normalized);
      if (challengeId) {
        onSent(challengeId);
        return;
      }
      // If the API returned a generic response without a challengeId or error,
      // avoid revealing whether the account exists.
      setGenericSent(true);
    } finally {
      setSubmitting(false);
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
            <AppBadge label="Recovery" variant="secondary" size="sm" />
          </View>

          {/* Editorial Introduction */}
          <View style={styles.introBlock}>
            <AppText variant="display" color="textPrimary">
              Forgot your password?
            </AppText>
            <AppText variant="body" color="textSecondary" style={styles.subtitle}>
              Enter your account email and we will send a one-time code to help you reset your password.
            </AppText>
          </View>

          {/* Recovery Card */}
          <AppCard variant="elevated" padding="lg" style={styles.card}>
            <View style={styles.iconRing}>
              <KeyRound size={24} color={colors.primary} strokeWidth={2} />
            </View>

            <AppInput
              label="Email Address"
              placeholder="you@university.edu"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              keyboardType="email-address"
              returnKeyType="done"
              leftIcon={<Mail size={17} color={colors.textMuted} strokeWidth={2} />}
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (validationError) setValidationError(null);
                if (genericSent) setGenericSent(false);
                if (error) clearError();
              }}
              onSubmitEditing={submit}
              error={validationError}
              helperText="Check your spam or junk folder if you don't see the email."
              accessibilityLabel="Email address"
            />

            {/* Generic Non-Enumerating Confirmation */}
            {genericSent && !error ? (
              <AppCard variant="outlined" padding="sm" style={styles.successBanner}>
                <View style={styles.bannerRow} accessibilityRole="text">
                  <CheckCircle2 size={16} color={colors.success} strokeWidth={2} />
                  <AppText variant="bodySmall" color="success" style={styles.bannerText}>
                    If an account matches that email address, reset instructions have been sent.
                  </AppText>
                </View>
              </AppCard>
            ) : null}

            {/* API / Network Error Banner */}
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
              label={submitting ? 'Sending Code...' : 'Send Reset Code'}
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
              accessibilityLabel="Send password reset code"
            />
          </AppCard>

          {/* Back to Sign In */}
          <View style={styles.backRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back to sign in"
              onPress={onBack}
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
  iconRing: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.s16
  },
  successBanner: {
    backgroundColor: colors.successSurface,
    borderColor: colors.success,
    marginBottom: spacing.s12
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
  }
});
