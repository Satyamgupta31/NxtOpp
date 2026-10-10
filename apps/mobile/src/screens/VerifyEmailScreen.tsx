import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { colors } from '../theme/colors';
import { AppButton, AppTextField } from '../components/ui';

export const VerifyEmailScreen: React.FC<{ challengeId: string; onBack: () => void }> = ({ challengeId: initialChallengeId, onBack }) => {
  const { verifyEmail, resendVerification, error, clearError } = useAuth();
  const [challengeId, setChallengeId] = useState(initialChallengeId);
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const submit = async () => {
    if (!/^\d{6}$/.test(code)) { setMessage('Enter the six-digit code from your email.'); return; }
    setMessage(null); clearError(); setSubmitting(true);
    await verifyEmail(challengeId, code);
    setSubmitting(false);
  };

  const resend = async () => {
    setMessage(null); clearError();
    const next = await resendVerification(challengeId);
    if (next) { setChallengeId(next); setMessage('A new code was sent.'); }
  };

  return <SafeAreaView style={styles.container}><KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.keyboard}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <Text style={styles.brand}>Nxt<Text style={styles.highlight}>Opp</Text></Text>
    <Text style={styles.title}>Check your email</Text>
    <Text style={styles.subtitle}>Enter the six-digit code we sent to verify your account.</Text>
    <AppTextField label="Verification code" keyboardType="number-pad" maxLength={6} value={code} onChangeText={setCode} error={message || error} />
    <AppButton label="Verify email" onPress={submit} loading={submitting} />
    <TouchableOpacity accessibilityRole="button" onPress={resend} style={styles.linkButton}><Text style={styles.link}>Resend code</Text></TouchableOpacity>
    <TouchableOpacity accessibilityRole="button" onPress={onBack} style={styles.linkButton}><Text style={styles.link}>Use a different email</Text></TouchableOpacity>
  </ScrollView></KeyboardAvoidingView></SafeAreaView>;
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.navy }, keyboard: { flex: 1 }, content: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  brand: { color: colors.white, fontSize: 36, fontWeight: '800', marginBottom: 40 }, highlight: { color: colors.teal }, title: { color: colors.white, fontSize: 28, fontWeight: '800', marginBottom: 8 }, subtitle: { color: '#CBD5E1', fontSize: 14, lineHeight: 20, marginBottom: 24 }, linkButton: { alignItems: 'center', padding: 16 }, link: { color: colors.teal, fontWeight: '700' }
});
