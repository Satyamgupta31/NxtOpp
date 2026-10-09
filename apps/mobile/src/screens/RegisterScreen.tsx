import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { colors } from '../theme/colors';
import { AppButton, AppTextField } from '../components/ui';

interface RegisterScreenProps { onLogin: () => void; }

export const RegisterScreen: React.FC<RegisterScreenProps> = ({ onLogin }) => {
  const { register, error, clearError } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const submit = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (name.trim().length < 2) return setValidationError('Enter your name.');
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) return setValidationError('Enter a valid email address.');
    if (password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
      return setValidationError('Password must be 8+ characters with an uppercase letter and number.');
    }
    if (password !== confirmation) return setValidationError('Passwords do not match.');
    setValidationError(null);
    clearError();
    setSubmitting(true);
    await register(name.trim(), normalizedEmail, password);
    setSubmitting(false);
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.keyboard}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.brand}>Nxt<Text style={styles.highlight}>Opp</Text></Text>
      <Text style={styles.title}>Create your account</Text>
      <Text style={styles.subtitle}>Join the student community discovering verified opportunities.</Text>
      <AppTextField label="Full name" placeholder="Your name" value={name} onChangeText={setName} />
      <AppTextField label="Email" autoCapitalize="none" keyboardType="email-address" placeholder="you@example.com" value={email} onChangeText={setEmail} />
      <AppTextField label="Password" secureTextEntry placeholder="8+ characters, uppercase and number" value={password} onChangeText={setPassword} />
      <AppTextField label="Confirm password" secureTextEntry placeholder="Repeat your password" value={confirmation} onChangeText={setConfirmation} error={validationError || error} />
      <AppButton label="Create account" onPress={submit} loading={submitting} />
      <TouchableOpacity accessibilityRole="button" onPress={onLogin} style={styles.linkButton}>
        <Text style={styles.link}>Already have an account? Sign in</Text>
      </TouchableOpacity>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.navy },
  keyboard: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  brand: { color: colors.white, fontSize: 32, fontWeight: '800', marginBottom: 24 },
  highlight: { color: colors.teal },
  title: { color: colors.white, fontSize: 26, fontWeight: '800', marginBottom: 8 },
  subtitle: { color: '#CBD5E1', fontSize: 14, lineHeight: 20, marginBottom: 20 },
  linkButton: { alignItems: 'center', padding: 16 },
  link: { color: colors.teal, fontWeight: '700' }
});
