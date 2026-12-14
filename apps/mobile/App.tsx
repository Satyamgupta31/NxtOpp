import React, { useEffect, useMemo, useReducer, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Platform,
  Pressable,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  View
} from 'react-native';
import { Bookmark, Compass, Home, Plus, User } from 'lucide-react-native';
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
import { OnboardingScreen } from './src/screens/onboarding/OnboardingScreen';
import { NotificationsScreen } from './src/screens/NotificationsScreen';
import { isProfileSetupComplete } from './src/onboarding/onboarding-state';
import { AppText } from './src/components/ui';
import { colors, radius, shadows, sizes, spacing } from './src/theme';
import { getActiveTab, initialNavigationState, navigationReducer } from './src/navigation/navigation-state';
import { StudentNavigation, TabName } from './src/navigation/types';

function StudentApp() {
  const { status, user, logout, updateUser } = useAuth();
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
        dispatch({
          type: 'RESET_TAB',
          tab: 'Explore',
          params: params as { initialSearch?: string; categoryId?: string } | undefined
        });
      } else if (screen === 'Contributions') {
        dispatch({ type: 'PUSH_CONTRIBUTIONS' });
      } else if (screen === 'Notifications') {
        dispatch({ type: 'PUSH_NOTIFICATIONS' });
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

    if (currentRoute.name === 'Notifications') {
      return <NotificationsScreen navigation={navigation} />;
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
      <SafeAreaView style={styles.authContainer}>
        <StatusBar barStyle="light-content" backgroundColor={colors.primaryDark} />
        <View style={styles.restoring}>
          <ActivityIndicator size="large" color={colors.secondary} />
          <AppText variant="body" color="onPrimary" style={styles.restoringText}>
            Restoring your session…
          </AppText>
        </View>
      </SafeAreaView>
    );
  }

  if (status === 'unauthenticated') {
    if (authScreen === 'verify' && verificationChallengeId) {
      return (
        <VerifyEmailScreen
          challengeId={verificationChallengeId}
          onBack={() => setAuthScreen('register')}
        />
      );
    }
    if (authScreen === 'forgot') {
      return (
        <ForgotPasswordScreen
          onBack={() => setAuthScreen('login')}
          onSent={(challengeId) => {
            setVerificationChallengeId(challengeId);
            setAuthScreen('reset');
          }}
        />
      );
    }
    if (authScreen === 'reset' && verificationChallengeId) {
      return (
        <ResetPasswordScreen
          challengeId={verificationChallengeId}
          onDone={() => setAuthScreen('login')}
        />
      );
    }
    return authScreen === 'login' ? (
      <LoginScreen
        onRegister={() => setAuthScreen('register')}
        onForgotPassword={() => setAuthScreen('forgot')}
      />
    ) : (
      <RegisterScreen
        onLogin={() => setAuthScreen('login')}
        onRegistered={(challengeId) => {
          if (challengeId) {
            setVerificationChallengeId(challengeId);
            setAuthScreen('verify');
          }
        }}
      />
    );
  }

  if (status === 'authenticated' && user && !isProfileSetupComplete(user)) {
    return (
      <SafeAreaView style={[styles.container, styles.containerCream]}>
        <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
        <OnboardingScreen
          user={user}
          onComplete={(updatedUser) => {
            updateUser(updatedUser);
            dispatch({ type: 'RESET_TAB', tab: 'Home' });
          }}
          onLogout={logout}
        />
      </SafeAreaView>
    );
  }

  const showTabBar = currentRoute.name === 'Tab';

  return (
    <SafeAreaView style={[styles.container, styles.containerCream]}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor={colors.background}
      />

      {/* Main Content Area */}
      <View style={styles.content}>{renderCurrentScreen()}</View>

      {/* Elevated Floating Bottom Navigation Dock */}
      {showTabBar ? (
        <View style={styles.dockWrapper} pointerEvents="box-none">
          <View style={styles.tabBar} accessibilityRole="tablist">
            <Pressable
              accessibilityRole="tab"
              accessibilityLabel="Home tab"
              accessibilityState={{ selected: activeTab === 'Home' }}
              style={({ pressed }) => [styles.tabItem, pressed && styles.tabPressed]}
              onPress={() => dispatch({ type: 'RESET_TAB', tab: 'Home' })}
            >
              <View style={[styles.iconWrap, activeTab === 'Home' && styles.iconWrapActive]}>
                <Home
                  size={20}
                  color={activeTab === 'Home' ? colors.primary : colors.textMuted}
                  strokeWidth={activeTab === 'Home' ? 2.3 : 1.8}
                />
              </View>
              <AppText
                variant="caption"
                color={activeTab === 'Home' ? 'primary' : 'textMuted'}
                style={[styles.tabLabel, activeTab === 'Home' && styles.tabLabelActive]}
              >
                Home
              </AppText>
            </Pressable>

            <Pressable
              accessibilityRole="tab"
              accessibilityLabel="Explore tab"
              accessibilityState={{ selected: activeTab === 'Explore' }}
              style={({ pressed }) => [styles.tabItem, pressed && styles.tabPressed]}
              onPress={() => dispatch({ type: 'RESET_TAB', tab: 'Explore' })}
            >
              <View style={[styles.iconWrap, activeTab === 'Explore' && styles.iconWrapActive]}>
                <Compass
                  size={20}
                  color={activeTab === 'Explore' ? colors.primary : colors.textMuted}
                  strokeWidth={activeTab === 'Explore' ? 2.3 : 1.8}
                />
              </View>
              <AppText
                variant="caption"
                color={activeTab === 'Explore' ? 'primary' : 'textMuted'}
                style={[styles.tabLabel, activeTab === 'Explore' && styles.tabLabelActive]}
              >
                Explore
              </AppText>
            </Pressable>

            <Pressable
              accessibilityRole="tab"
              accessibilityLabel="Contribute tab"
              accessibilityState={{ selected: activeTab === 'Contribute' }}
              style={({ pressed }) => [styles.tabItem, pressed && styles.tabPressed]}
              onPress={() => dispatch({ type: 'RESET_TAB', tab: 'Contribute' })}
            >
              <View
                style={[
                  styles.contributeCircle,
                  activeTab === 'Contribute' && styles.contributeCircleActive
                ]}
              >
                <Plus size={20} color={colors.onPrimary} strokeWidth={2.5} />
              </View>
              <AppText
                variant="caption"
                color={activeTab === 'Contribute' ? 'primary' : 'textMuted'}
                style={[styles.tabLabel, activeTab === 'Contribute' && styles.tabLabelActive]}
              >
                Contribute
              </AppText>
            </Pressable>

            <Pressable
              accessibilityRole="tab"
              accessibilityLabel="Saved tab"
              accessibilityState={{ selected: activeTab === 'Saved' }}
              style={({ pressed }) => [styles.tabItem, pressed && styles.tabPressed]}
              onPress={() => dispatch({ type: 'RESET_TAB', tab: 'Saved' })}
            >
              <View style={[styles.iconWrap, activeTab === 'Saved' && styles.iconWrapActive]}>
                <Bookmark
                  size={20}
                  color={activeTab === 'Saved' ? colors.primary : colors.textMuted}
                  strokeWidth={activeTab === 'Saved' ? 2.3 : 1.8}
                />
              </View>
              <AppText
                variant="caption"
                color={activeTab === 'Saved' ? 'primary' : 'textMuted'}
                style={[styles.tabLabel, activeTab === 'Saved' && styles.tabLabelActive]}
              >
                Saved
              </AppText>
            </Pressable>

            <Pressable
              accessibilityRole="tab"
              accessibilityLabel="Profile tab"
              accessibilityState={{ selected: activeTab === 'Profile' }}
              style={({ pressed }) => [styles.tabItem, pressed && styles.tabPressed]}
              onPress={() => dispatch({ type: 'RESET_TAB', tab: 'Profile' })}
            >
              <View style={[styles.iconWrap, activeTab === 'Profile' && styles.iconWrapActive]}>
                <User
                  size={20}
                  color={activeTab === 'Profile' ? colors.primary : colors.textMuted}
                  strokeWidth={activeTab === 'Profile' ? 2.3 : 1.8}
                />
              </View>
              <AppText
                variant="caption"
                color={activeTab === 'Profile' ? 'primary' : 'textMuted'}
                style={[styles.tabLabel, activeTab === 'Profile' && styles.tabLabelActive]}
              >
                Profile
              </AppText>
            </Pressable>
          </View>
        </View>
      ) : null}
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
  authContainer: {
    flex: 1,
    backgroundColor: colors.primary
  },
  container: {
    flex: 1,
    backgroundColor: colors.primary
  },
  containerCream: {
    backgroundColor: colors.background
  },
  content: {
    flex: 1,
    backgroundColor: colors.background
  },
  restoring: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.primaryDark
  },
  restoringText: {
    marginTop: spacing.s12
  },
  dockWrapper: {
    backgroundColor: colors.background,
    paddingTop: spacing.s8,
    paddingHorizontal: spacing.s16,
    paddingBottom: Platform.OS === 'android' ? spacing.s12 : spacing.s8
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.s8,
    paddingHorizontal: spacing.s8,
    justifyContent: 'space-around',
    alignItems: 'center',
    ...shadows.md
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    minHeight: sizes.minTouchTarget
  },
  tabPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.96 }]
  },
  iconWrap: {
    width: 40,
    height: 28,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2
  },
  iconWrapActive: {
    backgroundColor: colors.secondary
  },
  tabLabel: {
    fontSize: 11,
    lineHeight: 14
  },
  tabLabelActive: {
    fontWeight: '700'
  },
  contributeCircle: {
    width: 40,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 2,
    ...shadows.xs
  },
  contributeCircleActive: {
    backgroundColor: colors.primaryDark
  }
});
