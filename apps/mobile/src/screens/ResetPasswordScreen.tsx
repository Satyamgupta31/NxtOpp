import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { colors } from '../theme/colors';
import { AppButton, AppTextField } from '../components/ui';

export const ResetPasswordScreen: React.FC<{ challengeId: string; onDone: () => void }> = ({ challengeId, onDone }) => {
  const { resetPassword, error, clearError } = useAuth();
  const [code, setCode] = useState(''); const [password, setPassword] = useState(''); const [confirmation, setConfirmation] = useState(''); const [submitting, setSubmitting] = useState(false); const [validationError, setValidationError] = useState<string | null>(null);
  const submit = async () => {
    if (!/^\d{6}$/.test(code)) return setValidationError('Enter the six-digit code.');
    if (password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) return setValidationError('Password must be 8+ characters with an uppercase letter and number.');
    if (password !== confirmation) return setValidationError('Passwords do not match.');
    setValidationError(null); clearError(); setSubmitting(true); const ok = await resetPassword(challengeId, code, password, confirmation); setSubmitting(false); if (ok) onDone();
  };
  return <SafeAreaView style={styles.container}><KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.keyboard}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <Text style={styles.brand}>Nxt<Text style={styles.highlight}>Opp</Text></Text><Text style={styles.title}>Choose a new password</Text><Text style={styles.subtitle}>Enter the code from your email and your new password.</Text>
    <AppTextField label="Reset code" keyboardType="number-pad" maxLength={6} value={code} onChangeText={setCode} /><AppTextField label="New password" secureTextEntry value={password} onChangeText={setPassword} /><AppTextField label="Confirm password" secureTextEntry value={confirmation} onChangeText={setConfirmation} error={validationError || error} /><AppButton label="Reset password" onPress={submit} loading={submitting} /><TouchableOpacity accessibilityRole="button" onPress={onDone} style={styles.linkButton}><Text style={styles.link}>Back to sign in</Text></TouchableOpacity>
  </ScrollView></KeyboardAvoidingView></SafeAreaView>;
};
const styles = StyleSheet.create({ container: { flex: 1, backgroundColor: colors.navy }, keyboard: { flex: 1 }, content: { flexGrow: 1, justifyContent: 'center', padding: 24 }, brand: { color: colors.white, fontSize: 36, fontWeight: '800', marginBottom: 40 }, highlight: { color: colors.teal }, title: { color: colors.white, fontSize: 28, fontWeight: '800', marginBottom: 8 }, subtitle: { color: '#CBD5E1', fontSize: 14, lineHeight: 20, marginBottom: 24 }, linkButton: { alignItems: 'center', padding: 16 }, link: { color: colors.teal, fontWeight: '700' } });
