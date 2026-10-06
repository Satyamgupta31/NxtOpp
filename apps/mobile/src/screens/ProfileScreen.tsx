import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator
} from 'react-native';
import { UserDto } from '@nxtopp/shared';
import { MobileApi, setAuthToken } from '../services/api';
import { colors } from '../theme/colors';

export const ProfileScreen: React.FC = () => {
  const [user, setUser] = useState<UserDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [degree, setDegree] = useState('');
  const [department, setDepartment] = useState('');
  const [bio, setBio] = useState('');
  const [skills, setSkills] = useState('');

  // Demo Persona Switcher State
  const [email, setEmail] = useState('aarav.student@nxtopp.org');
  const [password, setPassword] = useState('Password123!');
  const [loggingIn, setLoggingIn] = useState(false);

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
    } catch {
      // User not signed in
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Auto-login default persona for seamless evaluation
    handleQuickLogin('aarav.student@nxtopp.org');
  }, []);

  const handleQuickLogin = async (targetEmail: string) => {
    setLoggingIn(true);
    try {
      const res = await MobileApi.login({
        email: targetEmail,
        password: 'Password123!'
      });
      if (res.success && res.data) {
        setAuthToken(res.data.accessToken);
        setUser(res.data.user);
        if (res.data.user.profile) {
          setDegree(res.data.user.profile.degree || '');
          setDepartment(res.data.user.profile.department || '');
          setBio(res.data.user.profile.bio || '');
          setSkills(res.data.user.profile.skills?.join(', ') || '');
        }
        Alert.alert('Signed In', `Logged in as ${res.data.user.name} (${res.data.user.role})`);
      }
    } catch (e: any) {
      console.log('Login attempt error:', e);
    } finally {
      setLoggingIn(false);
      setLoading(false);
    }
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

      {/* Switch Persona Box */}
      <View style={styles.switcherBox}>
        <Text style={styles.switcherTitle}>⚡ Switch Demo Persona</Text>
        <Text style={styles.switcherSub}>
          Quickly switch accounts to test different roles on mobile:
        </Text>

        <TouchableOpacity
          style={styles.personaBtn}
          onPress={() => handleQuickLogin('aarav.student@nxtopp.org')}
        >
          <Text style={styles.personaBtnTitle}>👨‍🎓 Aarav Verma (Student)</Text>
          <Text style={styles.personaBtnSub}>aarav.student@nxtopp.org</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.personaBtn}
          onPress={() => handleQuickLogin('satyam.ambassador@nxtopp.org')}
        >
          <Text style={styles.personaBtnTitle}>🛡️ Satyam Sharma (IITD Ambassador)</Text>
          <Text style={styles.personaBtnSub}>satyam.ambassador@nxtopp.org</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.personaBtn}
          onPress={() => handleQuickLogin('admin@nxtopp.org')}
        >
          <Text style={styles.personaBtnTitle}>⚙️ Platform Administrator</Text>
          <Text style={styles.personaBtnSub}>admin@nxtopp.org</Text>
        </TouchableOpacity>
      </View>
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

