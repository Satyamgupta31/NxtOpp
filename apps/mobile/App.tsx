import React, { useEffect, useMemo, useReducer, useState } from 'react';
import { ActivityIndicator, BackHandler, StyleSheet, View, Text, TouchableOpacity, SafeAreaView, StatusBar } from 'react-native';
import { AuthProvider, useAuth } from './src/auth/AuthContext';
import { HomeScreen } from './src/screens/HomeScreen';
import { ExploreScreen } from './src/screens/ExploreScreen';
import { ContributeScreen } from './src/screens/ContributeScreen';
import { ContributionsScreen } from './src/screens/ContributionsScreen';
import { DiscoveryDetailScreen } from './src/screens/DiscoveryDetailScreen';
import { SavedScreen } from './src/screens/SavedScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { RegisterScreen } from './src/screens/RegisterScreen';
import { VerifyEmailScreen } from './src/screens/VerifyEmailScreen';
import { ForgotPasswordScreen } from './src/screens/ForgotPasswordScreen';
import { ResetPasswordScreen } from './src/screens/ResetPasswordScreen';
import { colors } from './src/theme/colors';
import { getActiveTab, initialNavigationState, navigationReducer } from './src/navigation/navigation-state';
import { StudentNavigation, TabName } from './src/navigation/types';

function StudentApp() {
  const { status, logout } = useAuth();
  const [authScreen, setAuthScreen] = useState<'login' | 'register' | 'verify' | 'forgot' | 'reset'>('login');
  const [verificationChallengeId, setVerificationChallengeId] = useState<string | null>(null);
  const [navigationState, dispatch] = useReducer(navigationReducer, initialNavigationState);
  const activeTab = getActiveTab(navigationState);
  const currentRoute = navigationState.stack[navigationState.stack.length - 1];

  const navigation = useMemo<StudentNavigation>(() => ({
    navigate: (screen: string, params?: { id: string } | { initialSearch?: string; categoryId?: string }) => {
      if (screen === 'DiscoveryDetail' && params && 'id' in params) {
        dispatch({ type: 'PUSH_DETAIL', id: params.id });
      } else if (screen === 'Explore') {
        dispatch({ type: 'RESET_TAB', tab: 'Explore', params: params as { initialSearch?: string; categoryId?: string } | undefined });
      } else if (screen === 'Contributions') {
        dispatch({ type: 'PUSH_CONTRIBUTIONS' });
      } else if (screen === 'Home' || screen === 'Contribute' || screen === 'Saved' || screen === 'Profile') {
        dispatch({ type: 'RESET_TAB', tab: screen as TabName });
      }
    },
    goBack: () => dispatch({ type: 'GO_BACK' })
  }), []);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (navigationState.stack.length > 1) {
        dispatch({ type: 'GO_BACK' });
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [navigationState.stack.length]);

  const renderCurrentScreen = () => {
    if (currentRoute.name === 'Detail') {
      return (
        <DiscoveryDetailScreen
          route={{ params: { id: currentRoute.id } }}
          navigation={navigation}
        />
      );
    }

    if (currentRoute.name === 'Contributions') {
      return <ContributionsScreen navigation={navigation} />;
    }

    switch (currentRoute.tab) {
      case 'Home':
        return <HomeScreen navigation={navigation} />;
      case 'Explore':
        return <ExploreScreen navigation={navigation} route={{ params: currentRoute.params }} />;
      case 'Contribute':
        return <ContributeScreen navigation={navigation} />;
      case 'Saved':
        return <SavedScreen navigation={navigation} />;
      case 'Profile':
        return <ProfileScreen navigation={navigation} onLogout={logout} />;
      default:
        return <HomeScreen navigation={navigation} />;
    }
  };

  if (status === 'loading') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.restoring}>
          <ActivityIndicator size="large" color={colors.teal} />
          <Text style={styles.restoringText}>Restoring your session…</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (status === 'unauthenticated') {
    if (authScreen === 'verify' && verificationChallengeId) {
      return <VerifyEmailScreen challengeId={verificationChallengeId} onBack={() => setAuthScreen('register')} />;
    }
    if (authScreen === 'forgot') {
      return <ForgotPasswordScreen onBack={() => setAuthScreen('login')} onSent={(challengeId) => { setVerificationChallengeId(challengeId); setAuthScreen('reset'); }} />;
    }
    if (authScreen === 'reset' && verificationChallengeId) {
      return <ResetPasswordScreen challengeId={verificationChallengeId} onDone={() => setAuthScreen('login')} />;
    }
    return authScreen === 'login' ? (
      <LoginScreen onRegister={() => setAuthScreen('register')} onForgotPassword={() => setAuthScreen('forgot')} />
    ) : (
      <RegisterScreen onLogin={() => setAuthScreen('login')} onRegistered={(challengeId) => { setVerificationChallengeId(challengeId); setAuthScreen('verify'); }} />
    );
  }

  const showTabBar = currentRoute.name === 'Tab';

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={colors.navy} />
      
      {/* Main Content Area */}
      <View style={styles.content}>{renderCurrentScreen()}</View>

      {/* Bottom Navigation Tab Bar */}
      {showTabBar && <View style={styles.tabBar}>
        <TouchableOpacity
          accessibilityRole="tab"
          accessibilityLabel="Home tab"
          accessibilityState={{ selected: activeTab === 'Home' }}
          style={styles.tabItem}
          onPress={() => {
            dispatch({ type: 'RESET_TAB', tab: 'Home' });
          }}
        >
          <Text style={[styles.tabIcon, activeTab === 'Home' && styles.tabIconActive]}>
            🏠
          </Text>
          <Text style={[styles.tabLabel, activeTab === 'Home' && styles.tabLabelActive]}>
            Home
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityRole="tab"
          accessibilityLabel="Explore tab"
          accessibilityState={{ selected: activeTab === 'Explore' }}
          style={styles.tabItem}
          onPress={() => {
            dispatch({ type: 'RESET_TAB', tab: 'Explore' });
          }}
        >
          <Text style={[styles.tabIcon, activeTab === 'Explore' && styles.tabIconActive]}>
            🔍
          </Text>
          <Text style={[styles.tabLabel, activeTab === 'Explore' && styles.tabLabelActive]}>
            Explore
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityRole="tab"
          accessibilityLabel="Contribute tab"
          accessibilityState={{ selected: activeTab === 'Contribute' }}
          style={styles.tabItem}
          onPress={() => {
            dispatch({ type: 'RESET_TAB', tab: 'Contribute' });
          }}
        >
          <View style={styles.contributeIconCircle}>
            <Text style={styles.contributeIcon}>+</Text>
          </View>
          <Text style={[styles.tabLabel, activeTab === 'Contribute' && styles.tabLabelActive]}>
            Contribute
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityRole="tab"
          accessibilityLabel="Saved tab"
          accessibilityState={{ selected: activeTab === 'Saved' }}
          style={styles.tabItem}
          onPress={() => {
            dispatch({ type: 'RESET_TAB', tab: 'Saved' });
          }}
        >
          <Text style={[styles.tabIcon, activeTab === 'Saved' && styles.tabIconActive]}>
            ★
          </Text>
          <Text style={[styles.tabLabel, activeTab === 'Saved' && styles.tabLabelActive]}>
            Saved
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityRole="tab"
          accessibilityLabel="Profile tab"
          accessibilityState={{ selected: activeTab === 'Profile' }}
          style={styles.tabItem}
          onPress={() => {
            dispatch({ type: 'RESET_TAB', tab: 'Profile' });
          }}
        >
          <Text style={[styles.tabIcon, activeTab === 'Profile' && styles.tabIconActive]}>
            👤
          </Text>
          <Text style={[styles.tabLabel, activeTab === 'Profile' && styles.tabLabelActive]}>
            Profile
          </Text>
        </TouchableOpacity>
      </View>}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <StudentApp />
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.navy
  },
  content: {
    flex: 1,
    backgroundColor: '#F8FAFC'
  },
  restoring: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.navy
  },
  restoringText: {
    color: colors.white,
    marginTop: 12,
    fontSize: 14
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingVertical: 8,
    paddingBottom: 12,
    justifyContent: 'space-around',
    alignItems: 'center'
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    minHeight: 48
  },
  tabIcon: {
    fontSize: 20,
    color: '#94A3B8',
    marginBottom: 2
  },
  tabIconActive: {
    color: colors.teal
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.slate
  },
  tabLabelActive: {
    color: colors.navy,
    fontWeight: '700'
  },
  contributeIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.teal,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 2
  },
  contributeIcon: {
    color: colors.navyDark,
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 22
  }
});

