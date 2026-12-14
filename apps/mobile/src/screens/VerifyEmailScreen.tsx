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
  MailCheck,
  RotateCw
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

interface VerifyEmailScreenProps {
  challengeId: string;
  onBack: () => void;
}

export const VerifyEmailScreen: React.FC<VerifyEmailScreenProps> = ({
  challengeId: initialChallengeId,
  onBack
}) => {
  const { verifyEmail, resendVerification, error, clearError } = useAuth();
  const [challengeId, setChallengeId] = useState(initialChallengeId);
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);

  const isBusy = submitting || resending;

  const submit = async () => {
    if (isBusy) return;

    setResendSuccess(null);
    if (!/^\d{6}$/.test(code)) {
      setValidationError('Enter the six-digit code from your email.');
      return;
    }

    setValidationError(null);
    clearError();
    setSubmitting(true);
    try {
      await verifyEmail(challengeId, code);
    } finally {
      setSubmitting(false);
    }
  };

  const resend = async () => {
    if (isBusy) return;

    setValidationError(null);
    setResendSuccess(null);
    clearError();
    setResending(true);

    try {
      const next = await resendVerification(challengeId);
      if (next) {
        setChallengeId(next);
        setResendSuccess('A new six-digit verification code was sent to your email.');
      }
    } finally {
      setResending(false);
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
            <AppBadge label="Verification" variant="secondary" size="sm" />
          </View>

          {/* Editorial Introduction */}
          <View style={styles.introBlock}>
            <AppText variant="display" color="textPrimary">
              Verify your email
            </AppText>
            <AppText variant="body" color="textSecondary" style={styles.subtitle}>
              Enter the six-digit code sent to your inbox to activate your account and finish signing in.
            </AppText>
          </View>

          {/* Verification Card */}
          <AppCard variant="elevated" padding="lg" style={styles.card}>
            <View style={styles.iconRing}>
              <MailCheck size={26} color={colors.primary} strokeWidth={2} />
            </View>

            <AppInput
              label="6-Digit Verification Code"
              placeholder="000000"
              keyboardType="number-pad"
              maxLength={6}
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              returnKeyType="done"
              leftIcon={<KeyRound size={17} color={colors.textMuted} strokeWidth={2} />}
              value={code}
              onChangeText={(text) => {
                setCode(text.replace(/[^0-9]/g, ''));
                if (validationError) setValidationError(null);
                if (error) clearError();
              }}
              onSubmitEditing={submit}
              error={validationError}
              helperText="Can't find the email? Check your spam or junk folder."
              accessibilityLabel="Six digit verification code"
            />

            {/* Resend Success Feedback */}
            {resendSuccess ? (
              <AppCard variant="outlined" padding="sm" style={styles.successBanner}>
                <View style={styles.bannerRow} accessibilityRole="text">
                  <CheckCircle2 size={16} color={colors.success} strokeWidth={2} />
                  <AppText variant="bodySmall" color="success" style={styles.bannerText}>
                    {resendSuccess}
                  </AppText>
                </View>
              </AppCard>
            ) : null}

            {/* API / Challenge Error Feedback */}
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
              label={submitting ? 'Verifying...' : 'Verify Email'}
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
              accessibilityLabel="Verify email address"
            />

            <AppDivider verticalSpacing={spacing.s16} />

            <AppButton
              label={resending ? 'Sending New Code...' : 'Resend Code'}
              variant="outline"
              size="md"
              fullWidth
              loading={resending}
              disabled={isBusy}
              onPress={resend}
              leftIcon={
                !resending ? (
                  <RotateCw size={16} color={colors.primary} strokeWidth={2} />
                ) : undefined
              }
              accessibilityLabel="Resend verification code"
            />
          </AppCard>

          {/* Back / Different Email Navigation */}
          <View style={styles.backRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Use a different email address"
              onPress={onBack}
              disabled={isBusy}
              style={({ pressed }) => [
                styles.backBtn,
                pressed && styles.backBtnPressed
              ]}
            >
              <ArrowLeft size={16} color={colors.primary} strokeWidth={2.2} />
              <AppText variant="label" color="primary">
                Use a different email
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
