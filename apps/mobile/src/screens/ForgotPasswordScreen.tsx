import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { colors } from '../theme/colors';
import { AppButton, AppTextField } from '../components/ui';

export const ForgotPasswordScreen: React.FC<{ onBack: () => void; onSent: (challengeId: string) => void }> = ({ onBack, onSent }) => {
  const { forgotPassword, error, clearError } = useAuth();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const submit = async () => {
    const normalized = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(normalized)) { setValidationError('Enter a valid email address.'); return; }
    setValidationError(null); clearError(); setSubmitting(true);
    const challengeId = await forgotPassword(normalized); setSubmitting(false);
    if (challengeId) onSent(challengeId);
  };
  return <SafeAreaView style={styles.container}><KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.keyboard}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <Text style={styles.brand}>Nxt<Text style={styles.highlight}>Opp</Text></Text><Text style={styles.title}>Reset your password</Text><Text style={styles.subtitle}>We’ll send a one-time code to your account email.</Text>
    <AppTextField label="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} error={validationError || error} /><AppButton label="Send reset code" onPress={submit} loading={submitting} />
    <TouchableOpacity accessibilityRole="button" onPress={onBack} style={styles.linkButton}><Text style={styles.link}>Back to sign in</Text></TouchableOpacity>
  </ScrollView></KeyboardAvoidingView></SafeAreaView>;
};
const styles = StyleSheet.create({ container: { flex: 1, backgroundColor: colors.navy }, keyboard: { flex: 1 }, content: { flexGrow: 1, justifyContent: 'center', padding: 24 }, brand: { color: colors.white, fontSize: 36, fontWeight: '800', marginBottom: 40 }, highlight: { color: colors.teal }, title: { color: colors.white, fontSize: 28, fontWeight: '800', marginBottom: 8 }, subtitle: { color: '#CBD5E1', fontSize: 14, lineHeight: 20, marginBottom: 24 }, linkButton: { alignItems: 'center', padding: 16 }, link: { color: colors.teal, fontWeight: '700' } });
