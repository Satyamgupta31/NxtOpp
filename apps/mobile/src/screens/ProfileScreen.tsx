import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  TextInput,
  View
} from 'react-native';
import {
  AlertCircle,
  Bell,
  Bookmark,
  CheckCircle2,
  ChevronRight,
  FileText,
  GraduationCap,
  Link2,
  LogOut,
  MapPin,
  Pencil,
  Plus,
  Sparkles,
  X
} from 'lucide-react-native';
import { InstitutionDto, UserDto } from '@nxtopp/shared';
import { MobileApi } from '../services/api';
import {
  AppAvatar,
  AppBadge,
  AppButton,
  AppCard,
  AppDivider,
  AppEmptyState,
  AppIconButton,
  AppSkeleton,
  AppText
} from '../components/ui';
import { colors, radius, shadows, sizes, spacing, typography } from '../theme';
import { StudentNavigation } from '../navigation/types';
import { signInWithGoogle } from '../auth/google-signin';
import { useAuth } from '../auth/AuthContext';
import { DEGREE_SUGGESTIONS, DEPARTMENT_SUGGESTIONS } from '../onboarding/data';

interface ProfileScreenProps {
  navigation: StudentNavigation;
  onLogout: () => Promise<void>;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({ navigation, onLogout }) => {
  const { user: authUser, updateUser, googleLink } = useAuth();
  const [user, setUser] = useState<UserDto | null>(authUser);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [initialError, setInitialError] = useState<string | null>(null);
  const [identities, setIdentities] = useState<Array<{ provider: string; email?: string | null }>>(
    []
  );
  const [identityError, setIdentityError] = useState<string | null>(null);
  const [unreadNotifCount, setUnreadNotifCount] = useState<number>(0);
  const [savedCount, setSavedCount] = useState<number>(0);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Edit Modal State
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editName, setEditName] = useState('');
  const [editInstitutionId, setEditInstitutionId] = useState<string | null>(null);
  const [editDegree, setEditDegree] = useState('');
  const [editDepartment, setEditDepartment] = useState('');
  const [editAcademicYear, setEditAcademicYear] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editSkills, setEditSkills] = useState<string[]>([]);
  const [editInterests, setEditInterests] = useState<string[]>([]);
  const [editCareerInterests, setEditCareerInterests] = useState<string[]>([]);
  const [customSkill, setCustomSkill] = useState('');
  const [institutions, setInstitutions] = useState<InstitutionDto[]>([]);
  const [editError, setEditError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const fetchProfile = useCallback(
    async (isRefresh: boolean = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
        setInitialError(null);
      }

      try {
        const [meRes, linkedRes, instRes, notifRes, savedRes] = await Promise.all([
          MobileApi.getMe(),
          MobileApi.getLinkedIdentities().catch(() => ({ success: false, data: [] })),
          MobileApi.getInstitutions().catch(() => ({ success: false, data: [] })),
          MobileApi.getUnreadCount().catch(() => ({ success: false, data: { unreadCount: 0 } })),
          MobileApi.getSavedPosts().catch(() => ({ success: false, data: [] }))
        ]);

        if (meRes.success && meRes.data) {
          setUser(meRes.data);
          updateUser(meRes.data);
          setInitialError(null);
        } else if (!isRefresh) {
          setInitialError(meRes.error?.message || 'Could not load student profile.');
        }

        if (linkedRes && linkedRes.success && Array.isArray(linkedRes.data)) {
          setIdentities(linkedRes.data);
        }
        if (instRes && instRes.success && Array.isArray(instRes.data)) {
          setInstitutions(instRes.data);
        }
        if (notifRes && notifRes.success && notifRes.data) {
          setUnreadNotifCount(notifRes.data.unreadCount || 0);
        }
        if (savedRes && savedRes.success && Array.isArray(savedRes.data)) {
          setSavedCount(savedRes.data.length);
        }
      } catch {
        if (!isRefresh) {
          setInitialError('Network error. Check your connection and try again.');
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [updateUser]
  );

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  useEffect(() => {
    if (authUser) {
      setUser(authUser);
    }
  }, [authUser]);

  const profileCompletion = useMemo(() => {
    if (!user?.profile) return null;
    const checks = [
      Boolean(user.profile.institutionId || user.profile.institution?.name),
      Boolean(user.profile.degree?.trim()),
      Boolean(user.profile.department?.trim()),
      Boolean(user.profile.academicYear?.trim()),
      Array.isArray(user.profile.skills) && user.profile.skills.length > 0,
      Array.isArray(user.profile.interests) && user.profile.interests.length > 0,
      Boolean(user.profile.bio?.trim())
    ];
    const completed = checks.filter(Boolean).length;
    return Math.round((completed / checks.length) * 100);
  }, [user]);

  const openEditModal = () => {
    if (!user) return;
    setEditName(user.name || '');
    setEditInstitutionId(user.profile?.institutionId || null);
    setEditDegree(user.profile?.degree || '');
    setEditDepartment(user.profile?.department || '');
    setEditAcademicYear(user.profile?.academicYear || '');
    setEditLocation(user.profile?.location || '');
    setEditBio(user.profile?.bio || '');
    setEditSkills(Array.isArray(user.profile?.skills) ? [...user.profile.skills] : []);
    setEditInterests(Array.isArray(user.profile?.interests) ? [...user.profile.interests] : []);
    setEditCareerInterests(
      Array.isArray(user.profile?.careerInterests)
        ? user.profile.careerInterests.filter((c) => !c.startsWith('Mode:') && !c.startsWith('Goal:'))
        : []
    );
    setEditError(null);
    setEditModalVisible(true);
  };

  const handleSaveProfile = async () => {
    if (savingProfile) return;
    setEditError(null);

    const nameTrimmed = editName.trim();
    if (nameTrimmed && nameTrimmed.length < 2) {
      setEditError('Name must be at least 2 characters.');
      return;
    }
    if (nameTrimmed && nameTrimmed.length > 100) {
      setEditError('Name cannot exceed 100 characters.');
      return;
    }

    if (!editDegree.trim()) {
      setEditError('Degree program is required.');
      return;
    }
    if (editDegree.trim().length > 100) {
      setEditError('Degree program cannot exceed 100 characters.');
      return;
    }

    if (!editDepartment.trim()) {
      setEditError('Department is required.');
      return;
    }
    if (editDepartment.trim().length > 100) {
      setEditError('Department cannot exceed 100 characters.');
      return;
    }

    if (editAcademicYear.trim().length > 20) {
      setEditError('Academic year cannot exceed 20 characters.');
      return;
    }

    if (editLocation.trim().length > 100) {
      setEditError('Location cannot exceed 100 characters.');
      return;
    }

    if (editBio.trim().length > 500) {
      setEditError('Bio cannot exceed 500 characters.');
      return;
    }

    setSavingProfile(true);
    try {
      const payload = {
        name: nameTrimmed || undefined,
        institutionId: editInstitutionId || null,
        degree: editDegree.trim() || null,
        department: editDepartment.trim() || null,
        academicYear: editAcademicYear.trim() || null,
        location: editLocation.trim() || null,
        skills: editSkills,
        interests: editInterests,
        careerInterests: editCareerInterests,
        bio: editBio.trim() || null
      };

      const response = await MobileApi.updateProfile(payload);
      if (response.success && response.data) {
        setUser(response.data);
        updateUser(response.data);
        setEditModalVisible(false);
      } else {
        setEditError(response.error?.message || 'Failed to update profile. Please try again.');
      }
    } catch {
      setEditError('Network error. Check your connection and try again.');
    } finally {
      setSavingProfile(false);
    }
  };

  const performLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await onLogout();
    } catch {
      Alert.alert('Sign Out Failed', 'Could not complete sign out. Please try again.');
    } finally {
      setIsLoggingOut(false);
    }
  };

  const confirmLogout = () => {
    if (isLoggingOut) return;
    Alert.alert(
      'Sign out of NxtOpp?',
      'You will need to sign in again to access your saved opportunities and submissions.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign Out', style: 'destructive', onPress: performLogout }
      ]
    );
  };

  const handleAddSkillToEdit = () => {
    const trimmed = customSkill.trim();
    if (trimmed && !editSkills.includes(trimmed)) {
      setEditSkills([...editSkills, trimmed]);
      setCustomSkill('');
    }
  };

  const handleRemoveSkillFromEdit = (skill: string) => {
    setEditSkills(editSkills.filter((s) => s !== skill));
  };

  const linkProvider = async (provider: 'google' | 'orcid') => {
    setIdentityError(null);
    if (provider === 'google') {
      try {
        const idToken = await signInWithGoogle();
        if (await googleLink(idToken)) {
          const linked = await MobileApi.getLinkedIdentities();
          if (linked.success && linked.data) setIdentities(linked.data);
        }
      } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : 'Google linking failed.';
        setIdentityError(msg);
      }
      return;
    }

    const response = await MobileApi.startOAuthLink(provider);
    if (!response.success || !response.data?.authorizationUrl) {
      setIdentityError(response.error?.message || `${provider} linking is not configured yet.`);
      return;
    }
    await Linking.openURL(response.data.authorizationUrl);
  };

  if (loading && !user) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.body}>
        <AppCard variant="elevated" padding="lg" shadow="sm" style={styles.sectionSpacer}>
          <View style={styles.identityRow}>
            <AppSkeleton width={72} height={72} borderRadius={radius.full} />
            <View style={styles.identityMeta}>
              <AppSkeleton width="70%" height={22} style={styles.skeletonLine} />
              <AppSkeleton width="55%" height={14} style={styles.skeletonLine} />
              <AppSkeleton width={90} height={22} borderRadius={radius.xs} />
            </View>
          </View>
        </AppCard>
        {[0, 1, 2].map((idx) => (
          <AppCard key={idx} variant="elevated" padding="md" shadow="xs" style={styles.sectionSpacer}>
            <AppSkeleton width="45%" height={18} style={styles.skeletonLine} />
            <AppSkeleton width="100%" height={16} style={styles.skeletonLine} />
            <AppSkeleton width="80%" height={16} />
          </AppCard>
        ))}
      </ScrollView>
    );
  }

  if (!loading && !user && initialError) {
    return (
      <View style={styles.stateContainer}>
        <AppCard variant="outlined" padding="lg">
          <AppEmptyState
            icon={<AlertCircle size={26} color={colors.danger} strokeWidth={1.8} />}
            title="Unable to Load Profile"
            description={initialError}
            actionLabel="Retry Connection"
            onAction={() => fetchProfile()}
          />
        </AppCard>
      </View>
    );
  }

  const skills = user?.profile?.skills || [];
  const interests = user?.profile?.interests || [];
  const careerInterests = user?.profile?.careerInterests || [];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.body}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => fetchProfile(true)}
          colors={[colors.primary, colors.accent]}
          tintColor={colors.primary}
        />
      }
    >
      {user ? (
        <>
          {/* Student Identity Header */}
          <View style={styles.headerBlock}>
            <AppText variant="h1" color="textPrimary">
              Profile
            </AppText>
          </View>

          <AppCard variant="elevated" padding="lg" shadow="sm" style={styles.sectionSpacer}>
            <View style={styles.identityRow}>
              <AppAvatar name={user.name} size="xl" variant="primary" />
              <View style={styles.identityMeta}>
                <AppText variant="h3" color="textPrimary" numberOfLines={1}>
                  {user.name}
                </AppText>
                <AppText variant="bodySmall" color="textSecondary" numberOfLines={1}>
                  {user.email}
                </AppText>
                <View style={styles.badgeRow}>
                  <AppBadge label={user.role} variant="secondary" size="sm" />
                  {user.profile?.institution ? (
                    <AppBadge
                      label="Campus Linked"
                      variant="success"
                      size="sm"
                      icon={<CheckCircle2 size={11} color={colors.success} strokeWidth={2.2} />}
                    />
                  ) : null}
                </View>
              </View>
            </View>

            {user.profile?.degree || user.profile?.institution?.name ? (
              <View style={styles.academicSummaryPill}>
                <GraduationCap size={15} color={colors.primary} strokeWidth={2} />
                <AppText variant="bodySmall" color="textPrimary" numberOfLines={1} style={styles.summaryText}>
                  {[user.profile?.degree, user.profile?.academicYear, user.profile?.institution?.name]
                    .filter(Boolean)
                    .join(' · ')}
                </AppText>
              </View>
            ) : null}

            {profileCompletion !== null ? (
              <View style={styles.completionWrap}>
                <View style={styles.completionHeader}>
                  <AppText variant="caption" color="textSecondary">
                    Profile completeness
                  </AppText>
                  <AppText variant="caption" color="primary" style={styles.completionPct}>
                    {profileCompletion}%
                  </AppText>
                </View>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${profileCompletion}%` }]} />
                </View>
              </View>
            ) : null}

            <AppButton
              label="Edit profile & preferences"
              onPress={openEditModal}
              variant="outline"
              size="sm"
              leftIcon={<Pencil size={15} color={colors.primary} strokeWidth={2} />}
              style={styles.editBtn}
            />
          </AppCard>

          {/* Academic Profile Section */}
          <AppText variant="h4" color="textPrimary" style={styles.sectionTitle}>
            Your academic profile
          </AppText>
          <AppCard variant="elevated" padding="md" shadow="xs" style={styles.sectionSpacer}>
            <View style={styles.infoRow}>
              <AppText variant="caption" color="textMuted">
                INSTITUTION
              </AppText>
              <AppText variant="body" color="textPrimary" style={styles.infoValue}>
                {user.profile?.institution?.name || 'Independent / Not specified'}
              </AppText>
            </View>

            <AppDivider verticalSpacing={spacing.s12} />

            <View style={styles.twoColRow}>
              <View style={styles.halfCol}>
                <AppText variant="caption" color="textMuted">
                  DEGREE
                </AppText>
                <AppText variant="body" color="textPrimary" style={styles.infoValue}>
                  {user.profile?.degree || 'Not specified'}
                </AppText>
              </View>
              <View style={styles.halfCol}>
                <AppText variant="caption" color="textMuted">
                  ACADEMIC YEAR
                </AppText>
                <AppText variant="body" color="textPrimary" style={styles.infoValue}>
                  {user.profile?.academicYear || 'Not specified'}
                </AppText>
              </View>
            </View>

            <AppDivider verticalSpacing={spacing.s12} />

            <View style={styles.infoRow}>
              <AppText variant="caption" color="textMuted">
                DEPARTMENT / MAJOR
              </AppText>
              <AppText variant="body" color="textPrimary" style={styles.infoValue}>
                {user.profile?.department || 'Not specified'}
              </AppText>
            </View>

            {user.profile?.location ? (
              <>
                <AppDivider verticalSpacing={spacing.s12} />
                <View style={styles.locationRow}>
                  <MapPin size={15} color={colors.textSecondary} strokeWidth={2} />
                  <AppText variant="body" color="textPrimary">
                    {user.profile.location}
                  </AppText>
                </View>
              </>
            ) : null}

            {user.profile?.bio ? (
              <>
                <AppDivider verticalSpacing={spacing.s12} />
                <AppText variant="caption" color="textMuted">
                  ABOUT
                </AppText>
                <AppText variant="bodySmall" color="textSecondary" style={styles.bioText}>
                  {user.profile.bio}
                </AppText>
              </>
            ) : null}
          </AppCard>

          {/* Skills Section */}
          <View style={styles.sectionHeaderRow}>
            <AppText variant="h4" color="textPrimary">
              Your skills
            </AppText>
            <AppBadge label={`${skills.length}`} variant="secondary" size="sm" />
          </View>
          <AppCard variant="elevated" padding="md" shadow="xs" style={styles.sectionSpacer}>
            {skills.length > 0 ? (
              <View style={styles.chipWrap}>
                {skills.map((skill) => (
                  <AppBadge key={skill} label={skill} variant="secondary" size="md" />
                ))}
              </View>
            ) : (
              <View style={styles.emptyChipRow}>
                <AppText variant="bodySmall" color="textSecondary" style={styles.emptyChipText}>
                  Add technical or research skills to strengthen opportunity matches.
                </AppText>
                <AppButton label="Add skills" onPress={openEditModal} variant="outline" size="sm" />
              </View>
            )}
          </AppCard>

          {/* Interests Section */}
          <AppText variant="h4" color="textPrimary" style={styles.sectionTitle}>
            Your interests
          </AppText>
          <AppCard variant="elevated" padding="md" shadow="xs" style={styles.sectionSpacer}>
            {interests.length > 0 ? (
              <View style={styles.chipWrap}>
                {interests.map((opp) => (
                  <AppBadge
                    key={opp}
                    label={opp}
                    variant="neutral"
                    size="md"
                    icon={<Sparkles size={12} color={colors.primary} strokeWidth={2} />}
                  />
                ))}
              </View>
            ) : (
              <AppText variant="bodySmall" color="textSecondary">
                No opportunity interests selected yet. Update your preferences to tailor discovery.
              </AppText>
            )}

            {careerInterests.length > 0 ? (
              <>
                <AppDivider verticalSpacing={spacing.s12} />
                <AppText variant="caption" color="textMuted" style={styles.subLabel}>
                  CAREER & RESEARCH FOCUS
                </AppText>
                <View style={styles.chipWrap}>
                  {careerInterests.map((career) => (
                    <AppBadge key={career} label={career} variant="info" size="md" />
                  ))}
                </View>
              </>
            ) : null}
          </AppCard>

          {/* Activity & Shortcuts */}
          <AppText variant="h4" color="textPrimary" style={styles.sectionTitle}>
            Activity & shortcuts
          </AppText>
          <AppCard variant="elevated" padding="none" shadow="xs" style={styles.sectionSpacer}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="My Contributions"
              style={({ pressed }) => [styles.menuRow, pressed && styles.menuRowPressed]}
              onPress={() => navigation.navigate('Contributions')}
            >
              <View style={styles.menuLeft}>
                <View style={styles.menuIconBox}>
                  <FileText size={18} color={colors.primary} strokeWidth={2} />
                </View>
                <AppText variant="body" color="textPrimary" style={styles.menuLabel}>
                  My Contributions
                </AppText>
              </View>
              <ChevronRight size={18} color={colors.textMuted} strokeWidth={2} />
            </Pressable>

            <AppDivider verticalSpacing={0} />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Notifications"
              style={({ pressed }) => [styles.menuRow, pressed && styles.menuRowPressed]}
              onPress={() => navigation.navigate('Notifications')}
            >
              <View style={styles.menuLeft}>
                <View style={styles.menuIconBox}>
                  <Bell size={18} color={colors.primary} strokeWidth={2} />
                </View>
                <AppText variant="body" color="textPrimary" style={styles.menuLabel}>
                  Notifications
                </AppText>
              </View>
              <View style={styles.menuRight}>
                {unreadNotifCount > 0 ? (
                  <AppBadge label={`${unreadNotifCount}`} variant="accent" size="sm" />
                ) : null}
                <ChevronRight size={18} color={colors.textMuted} strokeWidth={2} />
              </View>
            </Pressable>

            <AppDivider verticalSpacing={0} />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Saved Opportunities"
              style={({ pressed }) => [styles.menuRow, pressed && styles.menuRowPressed]}
              onPress={() => navigation.navigate('Saved')}
            >
              <View style={styles.menuLeft}>
                <View style={styles.menuIconBox}>
                  <Bookmark size={18} color={colors.primary} strokeWidth={2} />
                </View>
                <AppText variant="body" color="textPrimary" style={styles.menuLabel}>
                  Saved Opportunities
                </AppText>
              </View>
              <View style={styles.menuRight}>
                {savedCount > 0 ? (
                  <AppBadge label={`${savedCount}`} variant="secondary" size="sm" />
                ) : null}
                <ChevronRight size={18} color={colors.textMuted} strokeWidth={2} />
              </View>
            </Pressable>
          </AppCard>

          {/* Linked Accounts */}
          <AppText variant="h4" color="textPrimary" style={styles.sectionTitle}>
            Linked accounts
          </AppText>
          <AppCard variant="elevated" padding="md" shadow="xs" style={styles.sectionSpacer}>
            <AppText variant="bodySmall" color="textSecondary" style={styles.linkedSubtitle}>
              Connect a verified identity for single-tap sign-in. Linking never merges accounts automatically.
            </AppText>

            {(['GOOGLE', 'ORCID'] as const).map((provider, index) => {
              const linkedIdentity = identities.find((identity) => identity.provider === provider);
              const linked = Boolean(linkedIdentity);
              const label = provider === 'GOOGLE' ? 'Google' : 'ORCID';

              return (
                <View key={provider}>
                  {index > 0 ? <AppDivider verticalSpacing={spacing.s12} /> : null}
                  <View style={styles.providerRow}>
                    <View style={styles.providerInfo}>
                      <View style={styles.menuIconBox}>
                        <Link2 size={17} color={colors.primary} strokeWidth={2} />
                      </View>
                      <View style={styles.providerTextCol}>
                        <AppText variant="body" color="textPrimary" style={styles.menuLabel}>
                          {label}
                        </AppText>
                        <AppText variant="caption" color={linked ? 'success' : 'textMuted'}>
                          {linked
                            ? linkedIdentity?.email
                              ? `Connected · ${linkedIdentity.email}`
                              : 'Connected'
                            : 'Not connected'}
                        </AppText>
                      </View>
                    </View>
                    {linked ? (
                      <AppBadge
                        label="Connected"
                        variant="success"
                        size="sm"
                        icon={<CheckCircle2 size={11} color={colors.success} strokeWidth={2.2} />}
                      />
                    ) : (
                      <AppButton
                        label="Link"
                        variant="outline"
                        size="sm"
                        onPress={() => linkProvider(provider.toLowerCase() as 'google' | 'orcid')}
                        accessibilityLabel={`Link ${label} account`}
                      />
                    )}
                  </View>
                </View>
              );
            })}

            {identityError ? (
              <AppText accessibilityRole="alert" variant="caption" color="danger" style={styles.identityError}>
                {identityError}
              </AppText>
            ) : null}
          </AppCard>

          {/* Account Settings & Sign Out */}
          <AppText variant="h4" color="textPrimary" style={styles.sectionTitle}>
            Account settings
          </AppText>
          <AppCard variant="elevated" padding="none" shadow="xs" style={styles.sectionSpacer}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Sign out of account"
              accessibilityState={{ busy: isLoggingOut, disabled: isLoggingOut }}
              disabled={isLoggingOut}
              style={({ pressed }) => [styles.menuRow, pressed && styles.menuRowPressed]}
              onPress={confirmLogout}
            >
              <View style={styles.menuLeft}>
                <View style={[styles.menuIconBox, styles.logoutIconBox]}>
                  <LogOut size={18} color={colors.danger} strokeWidth={2} />
                </View>
                <AppText variant="body" color="danger" style={styles.menuLabel}>
                  {isLoggingOut ? 'Signing out…' : 'Sign out of NxtOpp'}
                </AppText>
              </View>
              {isLoggingOut ? (
                <ActivityIndicator size="small" color={colors.danger} />
              ) : (
                <ChevronRight size={18} color={colors.textMuted} strokeWidth={2} />
              )}
            </Pressable>
          </AppCard>
        </>
      ) : (
        <View style={styles.stateContainer}>
          <AppCard variant="elevated" padding="lg">
            <AppEmptyState
              title="Not authenticated"
              description="Sign in to view your academic profile and saved opportunities."
            />
          </AppCard>
        </View>
      )}

      {/* EDIT PROFILE MODAL */}
      <Modal
        visible={editModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setEditModalVisible(false)}
      >
        <SafeAreaView style={styles.modalOverlay}>
          <KeyboardAvoidingView
            style={styles.modalFlex}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                <AppText variant="h3" color="textPrimary">
                  Edit Academic Profile
                </AppText>
                <AppIconButton
                  icon={<X size={20} color={colors.textPrimary} strokeWidth={2} />}
                  onPress={() => setEditModalVisible(false)}
                  accessibilityLabel="Close edit profile modal"
                  variant="subtle"
                />
              </View>

              {editError ? (
                <View style={styles.modalErrorBanner} accessibilityRole="alert">
                  <AlertCircle size={16} color={colors.danger} strokeWidth={2} />
                  <AppText variant="bodySmall" color="danger" style={styles.modalErrorText}>
                    {editError}
                  </AppText>
                </View>
              ) : null}

              <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled">
                <View style={styles.formGroup}>
                  <AppText variant="label" color="textSecondary" style={styles.formLabel}>
                    FULL NAME
                  </AppText>
                  <TextInput
                    style={styles.formInput}
                    value={editName}
                    onChangeText={setEditName}
                    placeholder="Your name"
                    placeholderTextColor={colors.textMuted}
                  />
                </View>

                <View style={styles.formGroup}>
                  <AppText variant="label" color="textSecondary" style={styles.formLabel}>
                    INSTITUTION
                  </AppText>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.chipRow}
                  >
                    {institutions.slice(0, 6).map((inst) => {
                      const active = editInstitutionId === inst.id;
                      return (
                        <Pressable
                          key={inst.id}
                          style={[styles.smallChip, active && styles.smallChipSelected]}
                          onPress={() => setEditInstitutionId(inst.id)}
                        >
                          <AppText
                            variant="caption"
                            color={active ? 'onPrimary' : 'textPrimary'}
                          >
                            {inst.name}
                          </AppText>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>

                <View style={styles.formGroup}>
                  <AppText variant="label" color="textSecondary" style={styles.formLabel}>
                    DEGREE / PROGRAM *
                  </AppText>
                  <TextInput
                    style={styles.formInput}
                    value={editDegree}
                    onChangeText={setEditDegree}
                    placeholder="e.g. B.Tech, M.Sc, Ph.D."
                    placeholderTextColor={colors.textMuted}
                  />
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.chipRow}
                  >
                    {DEGREE_SUGGESTIONS.slice(0, 6).map((deg) => {
                      const active = editDegree === deg;
                      return (
                        <Pressable
                          key={deg}
                          style={[styles.smallChip, active && styles.smallChipSelected]}
                          onPress={() => setEditDegree(deg)}
                        >
                          <AppText
                            variant="caption"
                            color={active ? 'onPrimary' : 'textPrimary'}
                          >
                            {deg}
                          </AppText>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>

                <View style={styles.formGroup}>
                  <AppText variant="label" color="textSecondary" style={styles.formLabel}>
                    DEPARTMENT / MAJOR *
                  </AppText>
                  <TextInput
                    style={styles.formInput}
                    value={editDepartment}
                    onChangeText={setEditDepartment}
                    placeholder="e.g. Computer Science"
                    placeholderTextColor={colors.textMuted}
                  />
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.chipRow}
                  >
                    {DEPARTMENT_SUGGESTIONS.slice(0, 6).map((dept) => {
                      const active = editDepartment === dept;
                      return (
                        <Pressable
                          key={dept}
                          style={[styles.smallChip, active && styles.smallChipSelected]}
                          onPress={() => setEditDepartment(dept)}
                        >
                          <AppText
                            variant="caption"
                            color={active ? 'onPrimary' : 'textPrimary'}
                          >
                            {dept}
                          </AppText>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>

                <View style={styles.formGroup}>
                  <AppText variant="label" color="textSecondary" style={styles.formLabel}>
                    YEAR / STUDY STAGE
                  </AppText>
                  <TextInput
                    style={styles.formInput}
                    value={editAcademicYear}
                    onChangeText={setEditAcademicYear}
                    placeholder="e.g. 3rd Year (Junior)"
                    placeholderTextColor={colors.textMuted}
                  />
                </View>

                <View style={styles.formGroup}>
                  <AppText variant="label" color="textSecondary" style={styles.formLabel}>
                    LOCATION
                  </AppText>
                  <TextInput
                    style={styles.formInput}
                    value={editLocation}
                    onChangeText={setEditLocation}
                    placeholder="e.g. Bengaluru, India"
                    placeholderTextColor={colors.textMuted}
                  />
                </View>

                <View style={styles.formGroup}>
                  <AppText variant="label" color="textSecondary" style={styles.formLabel}>
                    SKILLS ({editSkills.length})
                  </AppText>
                  <View style={styles.chipWrap}>
                    {editSkills.map((skill) => (
                      <Pressable
                        key={skill}
                        style={styles.editSkillChip}
                        onPress={() => handleRemoveSkillFromEdit(skill)}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove skill ${skill}`}
                      >
                        <AppText variant="caption" color="primary" style={styles.editSkillText}>
                          {skill}
                        </AppText>
                        <X size={12} color={colors.primary} strokeWidth={2.2} />
                      </Pressable>
                    ))}
                  </View>
                  <View style={styles.addRow}>
                    <TextInput
                      style={[styles.formInput, styles.addSkillInput]}
                      placeholder="Add a skill..."
                      placeholderTextColor={colors.textMuted}
                      value={customSkill}
                      onChangeText={setCustomSkill}
                      onSubmitEditing={handleAddSkillToEdit}
                    />
                    <AppButton
                      label="Add"
                      onPress={handleAddSkillToEdit}
                      variant="secondary"
                      size="sm"
                      leftIcon={<Plus size={14} color={colors.textPrimary} strokeWidth={2.2} />}
                    />
                  </View>
                </View>

                <View style={styles.formGroup}>
                  <AppText variant="label" color="textSecondary" style={styles.formLabel}>
                    BIO / SUMMARY ({editBio.length}/500)
                  </AppText>
                  <TextInput
                    style={[styles.formInput, styles.bioInput]}
                    multiline
                    maxLength={500}
                    value={editBio}
                    onChangeText={setEditBio}
                    placeholder="Short summary of your academic interests..."
                    placeholderTextColor={colors.textMuted}
                  />
                </View>
              </ScrollView>

              <View style={styles.modalFooter}>
                <AppButton
                  label="Cancel"
                  onPress={() => setEditModalVisible(false)}
                  variant="outline"
                  style={styles.footerBtn}
                />
                <AppButton
                  label="Save Changes"
                  onPress={handleSaveProfile}
                  variant="primary"
                  loading={savingProfile}
                  style={styles.footerBtn}
                />
              </View>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background
  },
  body: {
    paddingHorizontal: spacing.s20,
    paddingTop: spacing.s16,
    paddingBottom: spacing.s32
  },
  headerBlock: {
    marginBottom: spacing.s12
  },
  sectionSpacer: {
    marginBottom: spacing.s20
  },
  sectionTitle: {
    marginBottom: spacing.s12
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.s12
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s16
  },
  identityMeta: {
    flex: 1,
    minWidth: 0
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s8,
    marginTop: spacing.s8
  },
  academicSummaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s8,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.s12,
    paddingVertical: spacing.s8,
    marginTop: spacing.s16
  },
  summaryText: {
    flex: 1
  },
  completionWrap: {
    marginTop: spacing.s16
  },
  completionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6
  },
  completionPct: {
    fontWeight: '700'
  },
  progressTrack: {
    height: 6,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceMuted,
    overflow: 'hidden'
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.full,
    backgroundColor: colors.primary
  },
  editBtn: {
    marginTop: spacing.s16
  },
  infoRow: {
    gap: 2
  },
  infoValue: {
    fontWeight: '600',
    marginTop: 2
  },
  twoColRow: {
    flexDirection: 'row',
    gap: spacing.s12
  },
  halfCol: {
    flex: 1
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s8
  },
  bioText: {
    marginTop: spacing.s4
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s8
  },
  emptyChipRow: {
    gap: spacing.s12,
    alignItems: 'flex-start'
  },
  emptyChipText: {
    lineHeight: 20
  },
  subLabel: {
    marginBottom: spacing.s8
  },
  menuRow: {
    minHeight: sizes.buttonHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.s16,
    paddingVertical: spacing.s12
  },
  menuRowPressed: {
    backgroundColor: colors.surfaceAlt
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s12,
    flex: 1
  },
  menuRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s8
  },
  menuIconBox: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center'
  },
  logoutIconBox: {
    backgroundColor: colors.dangerSurface
  },
  menuLabel: {
    fontWeight: '600'
  },
  linkedSubtitle: {
    marginBottom: spacing.s16
  },
  providerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.s12
  },
  providerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s12,
    flex: 1
  },
  providerTextCol: {
    flex: 1
  },
  identityError: {
    marginTop: spacing.s12
  },
  stateContainer: {
    flex: 1,
    padding: spacing.s20,
    justifyContent: 'center'
  },
  skeletonLine: {
    marginBottom: spacing.s8
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end'
  },
  modalFlex: {
    flex: 1,
    justifyContent: 'flex-end'
  },
  modalContainer: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    maxHeight: '90%',
    paddingTop: spacing.s20,
    ...shadows.lg
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.s20,
    paddingBottom: spacing.s16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border
  },
  modalErrorBanner: {
    marginHorizontal: spacing.s20,
    marginTop: spacing.s12,
    backgroundColor: colors.dangerSurface,
    borderRadius: radius.sm,
    padding: spacing.s12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s8
  },
  modalErrorText: {
    flex: 1
  },
  modalScroll: {
    paddingHorizontal: spacing.s20,
    paddingTop: spacing.s16
  },
  formGroup: {
    marginBottom: spacing.s16
  },
  formLabel: {
    marginBottom: spacing.s8,
    letterSpacing: 0.5
  },
  formInput: {
    minHeight: sizes.inputHeight,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.s16,
    color: colors.textPrimary,
    ...typography.body
  },
  bioInput: {
    minHeight: 88,
    paddingTop: spacing.s12,
    textAlignVertical: 'top'
  },
  chipRow: {
    marginTop: spacing.s8
  },
  smallChip: {
    paddingHorizontal: spacing.s12,
    paddingVertical: spacing.s8,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: spacing.s8
  },
  smallChipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  editSkillChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.secondary,
    paddingHorizontal: spacing.s12,
    paddingVertical: 6,
    borderRadius: radius.full
  },
  editSkillText: {
    fontWeight: '600'
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s8,
    marginTop: spacing.s12
  },
  addSkillInput: {
    flex: 1
  },
  modalFooter: {
    flexDirection: 'row',
    gap: spacing.s12,
    paddingHorizontal: spacing.s20,
    paddingVertical: spacing.s16,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface
  },
  footerBtn: {
    flex: 1
  }
});
