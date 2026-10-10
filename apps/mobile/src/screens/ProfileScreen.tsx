import React, { useEffect, useState } from 'react';
import {
  Linking,
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity
} from 'react-native';
import { UserDto } from '@nxtopp/shared';
import { MobileApi } from '../services/api';
import { colors } from '../theme/colors';
import { StudentNavigation } from '../navigation/types';
import { signInWithGoogle } from '../auth/google-signin';
import { useAuth } from '../auth/AuthContext';

export const ProfileScreen: React.FC<{ navigation: StudentNavigation; onLogout: () => Promise<void> }> = ({ navigation, onLogout }) => {
  const { googleLink } = useAuth();
  const [user, setUser] = useState<UserDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [degree, setDegree] = useState('');
  const [department, setDepartment] = useState('');
  const [bio, setBio] = useState('');
  const [skills, setSkills] = useState('');
  const [identities, setIdentities] = useState<Array<{ provider: string; email?: string | null }>>([]);
  const [identityError, setIdentityError] = useState<string | null>(null);

  const fetchProfile = async () => {
    try {
      const res = await MobileApi.getMe();
      if (res.success && res.data) {
        setUser(res.data);
        if (res.data.profile) {
          setDegree(res.data.profile.degree || '');
          setDepartment(res.data.profile.department || '');
          setBio(res.data.profile.bio || '');
          setSkills(res.data.profile.skills?.join(', ') || '');
        }
      }
      const linked = await MobileApi.getLinkedIdentities();
      if (linked.success && linked.data) setIdentities(linked.data);
    } catch {
      // User not signed in
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const linkProvider = async (provider: 'google' | 'orcid') => {
    setIdentityError(null);
    if (provider === 'google') {
      try {
        const idToken = await signInWithGoogle();
        if (await googleLink(idToken)) {
          const linked = await MobileApi.getLinkedIdentities();
          if (linked.success && linked.data) setIdentities(linked.data);
        }
      } catch (error: any) { setIdentityError(error?.message || 'Google linking failed.'); }
      return;
    }
    const response = await MobileApi.startOAuthLink(provider);
    if (!response.success || !response.data?.authorizationUrl) {
      setIdentityError(response.error?.message || `${provider} linking is not configured yet.`);
      return;
    }
    await Linking.openURL(response.data.authorizationUrl);
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>User & Persona Profile</Text>
        <Text style={styles.headerSubtitle}>
          NxtOpp verified student profile & role manager.
        </Text>
      </View>

      {user ? (
        <View style={styles.profileCard}>
          <View style={styles.avatarRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{user.name.charAt(0)}</Text>
            </View>
            <View style={styles.userInfo}>
              <Text style={styles.userName}>{user.name}</Text>
              <Text style={styles.userEmail}>{user.email}</Text>
              <View style={styles.roleBadge}>
                <Text style={styles.roleText}>{user.role}</Text>
              </View>
            </View>
          </View>

          {user.profile && (
            <View style={styles.detailsList}>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Degree / Major:</Text>
                <Text style={styles.detailValue}>{user.profile.degree || 'Not specified'}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Department:</Text>
                <Text style={styles.detailValue}>{user.profile.department || 'Not specified'}</Text>
              </View>
              {user.profile.skills && user.profile.skills.length > 0 && (
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Skills:</Text>
                  <Text style={styles.detailValue}>{user.profile.skills.join(', ')}</Text>
                </View>
              )}
            </View>
          )}
        </View>
      ) : (
        <View style={styles.notLoggedIn}>
          <Text style={styles.notLoggedInText}>Not currently authenticated.</Text>
        </View>
      )}

      {user && (
        <TouchableOpacity accessibilityRole="button" style={styles.contributionsButton} onPress={() => navigation.navigate('Contributions')}>
          <Text style={styles.contributionsText}>My Contributions</Text>
        </TouchableOpacity>
      )}

      {user && (
        <View style={styles.identityCard}>
          <Text style={styles.identityTitle}>Linked accounts</Text>
          <Text style={styles.identitySubtitle}>Connect a provider for faster sign-in. Linking never merges accounts automatically.</Text>
          {(['GOOGLE', 'ORCID'] as const).map((provider) => {
            const linked = identities.some((identity) => identity.provider === provider);
            return <TouchableOpacity key={provider} accessibilityRole="button" style={styles.identityButton} disabled={linked} onPress={() => linkProvider(provider.toLowerCase() as 'google' | 'orcid')}>
              <Text style={styles.identityButtonText}>{linked ? `${provider === 'GOOGLE' ? 'Google' : 'ORCID'} linked` : `Link ${provider === 'GOOGLE' ? 'Google' : 'ORCID'}`}</Text>
            </TouchableOpacity>;
          })}
          {identityError ? <Text accessibilityRole="alert" style={styles.identityError}>{identityError}</Text> : null}
        </View>
      )}

      {user && (
        <TouchableOpacity accessibilityRole="button" style={styles.logoutButton} onPress={onLogout}>
          <Text style={styles.logoutText}>Log out</Text>
        </TouchableOpacity>
      )}

    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC'
  },
  header: {
    backgroundColor: colors.navy,
    paddingTop: 48,
    paddingHorizontal: 20,
    paddingBottom: 24
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.white,
    marginBottom: 4
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#94A3B8'
  },
  profileCard: {
    backgroundColor: colors.white,
    margin: 16,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.teal,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14
  },
  avatarText: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.navyDark
  },
  userInfo: {
    flex: 1
  },
  userName: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 2
  },
  userEmail: {
    fontSize: 13,
    color: colors.slate,
    marginBottom: 6
  },
  roleBadge: {
    backgroundColor: '#EFF6FF',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#BFDBFE'
  },
  roleText: {
    color: '#2563EB',
    fontWeight: '700',
    fontSize: 11
  },
  detailsList: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 12
  },
  detailRow: {
    marginBottom: 8
  },
  detailLabel: {
    fontSize: 11,
    color: colors.slate,
    fontWeight: '600',
    textTransform: 'uppercase'
  },
  detailValue: {
    fontSize: 13,
    color: colors.textPrimary,
    marginTop: 2
  },
  notLoggedIn: {
    padding: 24,
    alignItems: 'center'
  },
  notLoggedInText: {
    color: colors.slate
  },
  logoutButton: {
    marginHorizontal: 16,
    marginBottom: 32,
    minHeight: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FDA4AF',
    backgroundColor: '#FFF1F2',
    alignItems: 'center',
    justifyContent: 'center'
  },
  contributionsButton: {
    marginHorizontal: 16,
    marginBottom: 12,
    minHeight: 48,
    borderRadius: 8,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center'
  },
  contributionsText: {
    color: colors.white,
    fontWeight: '700'
  },
  logoutText: {
    color: '#BE123C',
    fontWeight: '700'
  },
  identityCard: { backgroundColor: colors.white, marginHorizontal: 16, marginBottom: 16, borderRadius: 12, padding: 16, borderWidth: 1, borderColor: colors.border },
  identityTitle: { fontSize: 16, fontWeight: '800', color: colors.textPrimary, marginBottom: 4 },
  identitySubtitle: { fontSize: 12, color: colors.slate, lineHeight: 18, marginBottom: 12 },
  identityButton: { minHeight: 44, justifyContent: 'center', borderRadius: 8, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: colors.borderStrong, paddingHorizontal: 12, marginBottom: 8 },
  identityButtonText: { color: colors.navy, fontWeight: '700' },
  identityError: { color: '#BE123C', fontSize: 12, marginTop: 4 },
  switcherBox: {
    backgroundColor: colors.white,
    marginHorizontal: 16,
    marginBottom: 32,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border
  },
  switcherTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 4
  },
  switcherSub: {
    fontSize: 12,
    color: colors.slate,
    marginBottom: 12
  },
  personaBtn: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8
  },
  personaBtnTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary
  },
  personaBtnSub: {
    fontSize: 11,
    color: colors.slate,
    marginTop: 2
  }
});

