import React, { useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { colors } from '../theme/colors';
import { AppButton, AppTextField } from '../components/ui';
import { MobileApi } from '../services/api';
import { signInWithGoogle } from '../auth/google-signin';

interface LoginScreenProps { onRegister: () => void; onForgotPassword: () => void; }

export const LoginScreen: React.FC<LoginScreenProps> = ({ onRegister, onForgotPassword }) => {
  const { login, googleLogin, error, clearError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [providerError, setProviderError] = useState<string | null>(null);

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

  const startProviderLogin = async (provider: 'google' | 'orcid') => {
    setProviderError(null);
    if (provider === 'google') {
      try {
        const idToken = await signInWithGoogle();
        await googleLogin(idToken);
      } catch (error: any) {
        setProviderError(error?.message || 'Google sign-in failed.');
      }
      return;
    }
    const response = await MobileApi.startOAuthLogin(provider);
    if (!response.success || !response.data?.authorizationUrl) {
      setProviderError(response.error?.message || `${provider} sign-in is not configured yet.`);
      return;
    }
    await Linking.openURL(response.data.authorizationUrl);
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
      <Text style={styles.providerHeading}>Or continue with</Text>
      <AppButton label="Continue with Google" variant="secondary" onPress={() => startProviderLogin('google')} />
      <AppButton label="Continue with ORCID" variant="secondary" onPress={() => startProviderLogin('orcid')} style={styles.providerButton} />
      {providerError ? <Text accessibilityRole="alert" style={styles.providerError}>{providerError}</Text> : null}
      <TouchableOpacity accessibilityRole="button" onPress={onForgotPassword} style={styles.linkButton}>
        <Text style={styles.link}>Forgot password?</Text>
      </TouchableOpacity>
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
  ,providerHeading: { color: '#CBD5E1', textAlign: 'center', marginVertical: 14, fontSize: 13 }, providerButton: { marginTop: 10 }, providerError: { color: '#FCA5A5', textAlign: 'center', marginTop: 8, fontSize: 12 }
});
