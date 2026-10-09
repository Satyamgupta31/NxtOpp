import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { colors } from '../theme/colors';
import { AppButton, AppTextField } from '../components/ui';

interface LoginScreenProps { onRegister: () => void; }

export const LoginScreen: React.FC<LoginScreenProps> = ({ onRegister }) => {
  const { login, error, clearError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const submit = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setValidationError('Enter your email and password.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      setValidationError('Enter a valid email address.');
      return;
    }
    setValidationError(null);
    clearError();
    setSubmitting(true);
    await login(normalizedEmail, password);
    setSubmitting(false);
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.keyboard}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.brand}>Nxt<Text style={styles.highlight}>Opp</Text></Text>
      <Text style={styles.title}>Welcome back</Text>
      <Text style={styles.subtitle}>Sign in to discover verified academic and career opportunities.</Text>
      <AppTextField label="Email" autoCapitalize="none" keyboardType="email-address" placeholder="you@example.com" value={email} onChangeText={setEmail} />
      <AppTextField label="Password" secureTextEntry placeholder="Your password" value={password} onChangeText={setPassword} error={validationError || error} />
      <AppButton label="Sign in" onPress={submit} loading={submitting} />
      <TouchableOpacity accessibilityRole="button" onPress={onRegister} style={styles.linkButton}>
        <Text style={styles.link}>Create a student account</Text>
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
  brand: { color: colors.white, fontSize: 36, fontWeight: '800', marginBottom: 40 },
  highlight: { color: colors.teal },
  title: { color: colors.white, fontSize: 28, fontWeight: '800', marginBottom: 8 },
  subtitle: { color: '#CBD5E1', fontSize: 14, lineHeight: 20, marginBottom: 24 },
  linkButton: { alignItems: 'center', padding: 16 },
  link: { color: colors.teal, fontWeight: '700' }
});
