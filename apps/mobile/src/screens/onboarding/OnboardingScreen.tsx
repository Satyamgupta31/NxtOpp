import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  View
} from 'react-native';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  Check,
  CheckCircle2,
  Circle,
  Code2,
  Compass,
  Cpu,
  Edit3,
  Globe,
  GraduationCap,
  LogOut,
  MapPin,
  Microscope,
  Palette,
  Plus,
  Rocket,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  X,
  Zap
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { InstitutionDto, UserDto } from '@nxtopp/shared';
import { MobileApi } from '../../services/api';
import {
  AppBadge,
  AppButton,
  AppCard,
  AppDivider,
  AppIconButton,
  AppSkeleton,
  AppText
} from '../../components/ui';
import { AppInput } from '../../components/ui/AppInput';
import { colors, radius, sizes, spacing } from '../../theme';
import {
  ACADEMIC_YEAR_OPTIONS,
  CAREER_FOCUS_OPTIONS,
  DEGREE_SUGGESTIONS,
  DEPARTMENT_SUGGESTIONS,
  LEARNING_GOAL_SUGGESTIONS,
  LOCATION_PREFERENCES,
  OPPORTUNITY_INTERESTS,
  OPPORTUNITY_MODES,
  SKILL_CATEGORIES
} from '../../onboarding/data';
import {
  OnboardingDraft,
  buildUpdateProfilePayload,
  createInitialDraftFromUser,
  validateStep
} from '../../onboarding/onboarding-state';
import {
  clearOnboardingDraft,
  getOnboardingDraft,
  saveOnboardingDraft
} from '../../onboarding/onboarding-storage';

interface OnboardingScreenProps {
  user: UserDto;
  onComplete: (updatedUser: UserDto) => void;
  onLogout: () => Promise<void>;
}

const STEP_TITLES = [
  'Welcome',
  'Academic Identity',
  'Skills & Capabilities',
  'Interests & Focus',
  'Preferences',
  'Goals & Elevator Pitch',
  'Review & Confirmation'
] as const;

function getSkillCategoryIcon(id: string): LucideIcon {
  switch (id) {
    case 'programming':
      return Code2;
    case 'ai-ml':
    case 'hardware':
      return Cpu;
    case 'research':
      return BookOpen;
    case 'design':
      return Palette;
    case 'business':
      return Rocket;
    case 'finance':
      return TrendingUp;
    case 'leadership':
      return Users;
    case 'science':
      return Microscope;
    default:
      return Sparkles;
  }
}

function getModeIcon(id: string): LucideIcon {
  switch (id) {
    case 'ONLINE':
      return Globe;
    case 'IN_PERSON':
      return MapPin;
    default:
      return Users;
  }
}

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({
  user,
  onComplete,
  onLogout
}) => {
  const [draft, setDraft] = useState<OnboardingDraft>(() => createInitialDraftFromUser(user));
  const [institutions, setInstitutions] = useState<InstitutionDto[]>([]);
  const [institutionSearch, setInstitutionSearch] = useState('');
  const [institutionsLoading, setInstitutionsLoading] = useState(false);
  const [activeSkillCategory, setActiveSkillCategory] = useState<string>('programming');
  const [customSkillInput, setCustomSkillInput] = useState('');
  const [customInterestInput, setCustomInterestInput] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);

  // Load draft from storage on mount
  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const saved = await getOnboardingDraft(user.id);
        if (saved && isMounted) {
          setDraft(saved);
        }
      } catch {
        // Fallback to initial draft
      } finally {
        if (isMounted) setInitialLoading(false);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, [user.id]);

  // Load active institutions
  useEffect(() => {
    let isMounted = true;
    setInstitutionsLoading(true);
    MobileApi.getInstitutions()
      .then((res) => {
        if (res.success && res.data && isMounted) {
          setInstitutions(res.data);
        }
      })
      .catch(() => {
        // Institutions can be empty or offline
      })
      .finally(() => {
        if (isMounted) setInstitutionsLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // Persist draft on changes
  const updateDraft = (updater: (prev: OnboardingDraft) => OnboardingDraft) => {
    setDraft((prev) => {
      const next = updater(prev);
      saveOnboardingDraft(user.id, next).catch(() => undefined);
      return next;
    });
  };

  const handleNextStep = () => {
    const validation = validateStep(draft.step, draft);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }
    setErrors({});
    if (draft.step < 7) {
      updateDraft((prev) => ({ ...prev, step: prev.step + 1 }));
    }
  };

  const handlePrevStep = () => {
    setErrors({});
    if (draft.step > 1) {
      updateDraft((prev) => ({ ...prev, step: prev.step - 1 }));
    }
  };

  const jumpToStep = (targetStep: number) => {
    setErrors({});
    updateDraft((prev) => ({ ...prev, step: targetStep }));
  };

  const handleToggleSkill = (skill: string) => {
    updateDraft((prev) => {
      const exists = prev.skills.includes(skill);
      return {
        ...prev,
        skills: exists ? prev.skills.filter((s) => s !== skill) : [...prev.skills, skill]
      };
    });
  };

  const handleAddCustomSkill = () => {
    const trimmed = customSkillInput.trim();
    if (!trimmed) return;
    if (!draft.skills.includes(trimmed)) {
      updateDraft((prev) => ({ ...prev, skills: [...prev.skills, trimmed] }));
    }
    setCustomSkillInput('');
  };

  const handleToggleInterest = (interest: string) => {
    updateDraft((prev) => {
      const exists = prev.interests.includes(interest);
      return {
        ...prev,
        interests: exists ? prev.interests.filter((i) => i !== interest) : [...prev.interests, interest]
      };
    });
  };

  const handleToggleCareerFocus = (focus: string) => {
    updateDraft((prev) => {
      const exists = prev.careerInterests.includes(focus);
      return {
        ...prev,
        careerInterests: exists
          ? prev.careerInterests.filter((f) => f !== focus)
          : [...prev.careerInterests, focus]
      };
    });
  };

  const handleAddCustomInterest = () => {
    const trimmed = customInterestInput.trim();
    if (!trimmed) return;
    if (!draft.interests.includes(trimmed)) {
      updateDraft((prev) => ({ ...prev, interests: [...prev.interests, trimmed] }));
    }
    setCustomInterestInput('');
  };

  const handleToggleMode = (modeId: string) => {
    updateDraft((prev) => {
      const exists = prev.preferredModes.includes(modeId);
      const nextModes = exists
        ? prev.preferredModes.filter((m) => m !== modeId)
        : [...prev.preferredModes, modeId];
      return {
        ...prev,
        preferredModes: nextModes.length === 0 ? ['ONLINE'] : nextModes
      };
    });
  };

  const handleToggleLearningGoal = (goal: string) => {
    updateDraft((prev) => {
      const exists = prev.learningGoals.includes(goal);
      return {
        ...prev,
        learningGoals: exists ? prev.learningGoals.filter((g) => g !== goal) : [...prev.learningGoals, goal]
      };
    });
  };

  const handleSubmitProfile = async () => {
    if (submitting) return;
    setSubmitError(null);
    setSubmitting(true);

    try {
      const payload = buildUpdateProfilePayload(draft);
      const response = await MobileApi.updateProfile(payload);

      if (response.success && response.data) {
        await clearOnboardingDraft(user.id);
        onComplete(response.data);
      } else {
        setSubmitError(
          response.error?.message || 'Could not save your profile setup. Please try again.'
        );
      }
    } catch {
      setSubmitError('Network failure. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredInstitutions = useMemo(() => {
    if (!institutionSearch.trim()) return institutions.slice(0, 8);
    const query = institutionSearch.toLowerCase();
    return institutions
      .filter(
        (inst) =>
          inst.name.toLowerCase().includes(query) || inst.location?.toLowerCase().includes(query)
      )
      .slice(0, 10);
  }, [institutions, institutionSearch]);

  if (initialLoading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
        <View style={styles.loadingWrap}>
          <AppCard variant="elevated" padding="lg" style={styles.loadingCard}>
            <AppSkeleton width={48} height={48} borderRadius={radius.pill} />
            <AppSkeleton width="65%" height={22} style={styles.skeletonSpacer} />
            <AppSkeleton width="90%" height={14} style={styles.skeletonSpacer} />
            <AppSkeleton width="100%" height={80} style={styles.skeletonSpacer} />
            <AppText variant="bodySmall" color="textSecondary" style={styles.loadingLabel}>
              Restoring your setup progress...
            </AppText>
          </AppCard>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />

      {/* Top Navigation & Progress Header */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          {draft.step > 1 ? (
            <AppIconButton
              icon={<ArrowLeft size={20} color={colors.textPrimary} strokeWidth={2.2} />}
              onPress={handlePrevStep}
              variant="surface"
              accessibilityLabel="Go back to previous step"
            />
          ) : (
            <View style={styles.brandMark}>
              <Compass size={18} color={colors.primary} strokeWidth={2.2} />
            </View>
          )}

          <View style={styles.brandCenter}>
            <AppText variant="label" color="textPrimary">
              NxtOpp Setup
            </AppText>
            <AppText variant="caption" color="textSecondary">
              {`Step ${draft.step} of 7`}
            </AppText>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sign out of account"
            onPress={onLogout}
            style={({ pressed }) => [
              styles.signOutBtn,
              pressed && styles.signOutBtnPressed
            ]}
          >
            <LogOut size={15} color={colors.danger} strokeWidth={2} />
            <AppText variant="caption" color="danger">
              Sign out
            </AppText>
          </Pressable>
        </View>

        <View
          style={styles.progressContainer}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 1, max: 7, now: draft.step }}
          accessibilityLabel={`Step ${draft.step} of 7: ${STEP_TITLES[draft.step - 1]}`}
        >
          <View style={styles.progressMetaRow}>
            <AppText variant="caption" color="primary" style={styles.progressStepLabel}>
              {STEP_TITLES[draft.step - 1]}
            </AppText>
            <AppText variant="caption" color="textMuted">
              {`${Math.round((draft.step / 7) * 100)}%`}
            </AppText>
          </View>
          <View style={styles.progressBarTrack}>
            <View
              style={[
                styles.progressBarFill,
                { width: `${(draft.step / 7) * 100}%` }
              ]}
            />
          </View>
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.flexOne}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.contentScroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* STEP 1: WELCOME */}
          {draft.step === 1 && (
            <View style={styles.stepWrap}>
              <AppCard variant="elevated" padding="lg" style={styles.heroCard}>
                <View style={styles.heroBadgeRow}>
                  <AppBadge label="Personalized Discovery" variant="secondary" size="sm" />
                </View>
                <View style={styles.heroIconRing}>
                  <GraduationCap size={30} color={colors.primary} strokeWidth={2} />
                </View>
                <AppText variant="h1" color="textPrimary" style={styles.heroTitle}>
                  {`Welcome, ${user.name}`}
                </AppText>
                <AppText variant="body" color="textSecondary" style={styles.heroSubtitle}>
                  Set up your academic profile so NxtOpp can surface relevant scholarships, internships, research grants, and hackathons.
                </AppText>
              </AppCard>

              <View style={styles.valueList}>
                <AppCard variant="outlined" padding="md">
                  <View style={styles.valueRow}>
                    <View style={styles.valueIconBox}>
                      <Target size={18} color={colors.primary} strokeWidth={2} />
                    </View>
                    <View style={styles.valueCopy}>
                      <AppText variant="label" color="textPrimary">
                        Relevant matches in one place
                      </AppText>
                      <AppText variant="bodySmall" color="textSecondary" style={styles.valueDesc}>
                        Discover opportunities filtered to your degree, skills, and preferred formats.
                      </AppText>
                    </View>
                  </View>
                </AppCard>

                <AppCard variant="outlined" padding="md">
                  <View style={styles.valueRow}>
                    <View style={styles.valueIconBox}>
                      <Zap size={18} color={colors.primary} strokeWidth={2} />
                    </View>
                    <View style={styles.valueCopy}>
                      <AppText variant="label" color="textPrimary">
                        Drafts saved automatically
                      </AppText>
                      <AppText variant="bodySmall" color="textSecondary" style={styles.valueDesc}>
                        Pause anytime and pick up right where you left off.
                      </AppText>
                    </View>
                  </View>
                </AppCard>

                <AppCard variant="outlined" padding="md">
                  <View style={styles.valueRow}>
                    <View style={styles.valueIconBox}>
                      <ShieldCheck size={18} color={colors.primary} strokeWidth={2} />
                    </View>
                    <View style={styles.valueCopy}>
                      <AppText variant="label" color="textPrimary">
                        Always editable
                      </AppText>
                      <AppText variant="bodySmall" color="textSecondary" style={styles.valueDesc}>
                        Update your academic details and interests anytime from your Profile.
                      </AppText>
                    </View>
                  </View>
                </AppCard>
              </View>

              <AppButton
                label="Personalize My Experience"
                variant="primary"
                size="lg"
                fullWidth
                onPress={handleNextStep}
                rightIcon={<ArrowRight size={18} color={colors.onPrimary} strokeWidth={2.2} />}
                accessibilityLabel="Personalize my experience"
              />
            </View>
          )}

          {/* STEP 2: ACADEMIC IDENTITY */}
          {draft.step === 2 && (
            <AppCard variant="elevated" padding="lg">
              <AppText variant="h2" color="textPrimary">
                Academic Identity
              </AppText>
              <AppText variant="bodySmall" color="textSecondary" style={styles.stepSubtitle}>
                Tell us where and what you study so eligibility checks and recommendations stay accurate.
              </AppText>
              <AppDivider />

              {/* Institution Autocomplete */}
              <View style={styles.fieldGroup}>
                <AppInput
                  label="College / University"
                  placeholder="Search your college or university..."
                  leftIcon={<Search size={16} color={colors.textMuted} strokeWidth={2} />}
                  value={institutionSearch}
                  onChangeText={setInstitutionSearch}
                  containerStyle={styles.compactInputContainer}
                />

                {draft.institutionName ? (
                  <AppCard variant="outlined" padding="md" style={styles.selectedInstCard}>
                    <View style={styles.selectedInstRow}>
                      <View style={styles.flexOne}>
                        <AppText variant="caption" color="textSecondary">
                          Selected institution
                        </AppText>
                        <AppText variant="label" color="textPrimary" style={styles.selectedInstName}>
                          {draft.institutionName}
                        </AppText>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Change selected institution"
                        onPress={() =>
                          updateDraft((prev) => ({
                            ...prev,
                            institutionId: null,
                            institutionName: ''
                          }))
                        }
                        style={styles.inlineActionBtn}
                      >
                        <AppText variant="label" color="primary">
                          Change
                        </AppText>
                      </Pressable>
                    </View>
                  </AppCard>
                ) : null}

                {!draft.institutionName && filteredInstitutions.length > 0 ? (
                  <ScrollView
                    style={styles.instDropdown}
                    nestedScrollEnabled
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator
                  >
                    {institutionsLoading ? (
                      <ActivityIndicator size="small" color={colors.primary} style={styles.dropdownLoader} />
                    ) : null}
                    {filteredInstitutions.map((inst) => (
                      <Pressable
                        key={inst.id}
                        accessibilityRole="button"
                        accessibilityLabel={`Select ${inst.name}`}
                        style={({ pressed }) => [
                          styles.instDropdownItem,
                          pressed && styles.instDropdownItemPressed
                        ]}
                        onPress={() => {
                          updateDraft((prev) => ({
                            ...prev,
                            institutionId: inst.id,
                            institutionName: inst.name,
                            location: prev.location || inst.location || ''
                          }));
                          setInstitutionSearch('');
                        }}
                      >
                        <AppText variant="label" color="textPrimary">
                          {inst.name}
                        </AppText>
                        {inst.location ? (
                          <AppText variant="caption" color="textSecondary">
                            {inst.location}
                          </AppText>
                        ) : null}
                      </Pressable>
                    ))}
                  </ScrollView>
                ) : null}

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Use custom institution ${institutionSearch.trim() || 'My Institution'}`}
                  style={styles.customInstBtn}
                  onPress={() => {
                    const custom = institutionSearch.trim() || 'Other / Independent';
                    updateDraft((prev) => ({
                      ...prev,
                      institutionId: null,
                      institutionName: custom,
                      customInstitutionName: custom
                    }));
                  }}
                >
                  <Plus size={14} color={colors.primary} strokeWidth={2.2} />
                  <AppText variant="caption" color="primary" style={styles.customInstText}>
                    {`Can't find it? Use "${institutionSearch.trim() || 'My Institution'}"`}
                  </AppText>
                </Pressable>
              </View>

              {/* Degree / Program */}
              <AppInput
                label="Degree / Program *"
                placeholder="e.g. B.Tech, B.Sc, M.Tech, Ph.D."
                value={draft.degree}
                onChangeText={(text) => updateDraft((prev) => ({ ...prev, degree: text }))}
                error={errors.degree}
                containerStyle={styles.compactInputContainer}
              />
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                {DEGREE_SUGGESTIONS.map((deg) => {
                  const selected = draft.degree === deg;
                  return (
                    <Pressable
                      key={deg}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      style={[styles.chip, selected && styles.chipSelected]}
                      onPress={() => updateDraft((prev) => ({ ...prev, degree: deg }))}
                    >
                      <AppText variant="caption" color={selected ? 'onPrimary' : 'textSecondary'}>
                        {deg}
                      </AppText>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* Department / Major */}
              <AppInput
                label="Department / Major *"
                placeholder="e.g. Computer Science, Mechanical, Economics"
                value={draft.department}
                onChangeText={(text) => updateDraft((prev) => ({ ...prev, department: text }))}
                error={errors.department}
                containerStyle={styles.compactInputContainer}
              />
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                {DEPARTMENT_SUGGESTIONS.map((dept) => {
                  const selected = draft.department === dept;
                  return (
                    <Pressable
                      key={dept}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      style={[styles.chip, selected && styles.chipSelected]}
                      onPress={() => updateDraft((prev) => ({ ...prev, department: dept }))}
                    >
                      <AppText variant="caption" color={selected ? 'onPrimary' : 'textSecondary'}>
                        {dept}
                      </AppText>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* Academic Year / Stage */}
              <View style={styles.fieldGroup}>
                <AppText variant="label" color="textPrimary" style={styles.fieldLabel}>
                  Current Year / Study Stage
                </AppText>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipRowNoMargin}
                >
                  {ACADEMIC_YEAR_OPTIONS.map((yr) => {
                    const selected = draft.academicYear === yr;
                    return (
                      <Pressable
                        key={yr}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        style={[styles.chip, selected && styles.chipSelected]}
                        onPress={() => updateDraft((prev) => ({ ...prev, academicYear: yr }))}
                      >
                        <AppText variant="caption" color={selected ? 'onPrimary' : 'textSecondary'}>
                          {yr}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              {/* Semester & Graduation Year */}
              <View style={styles.rowTwoCols}>
                <View style={styles.colHalf}>
                  <AppInput
                    label="Semester"
                    placeholder="e.g. Sem 5"
                    value={draft.semester}
                    onChangeText={(text) => updateDraft((prev) => ({ ...prev, semester: text }))}
                    helperText="Optional"
                  />
                </View>
                <View style={styles.colHalf}>
                  <AppInput
                    label="Graduation Year"
                    placeholder="e.g. 2027"
                    keyboardType="number-pad"
                    value={draft.graduationYear}
                    onChangeText={(text) => updateDraft((prev) => ({ ...prev, graduationYear: text }))}
                  />
                </View>
              </View>

              <AppInput
                label="City / Campus Location"
                placeholder="e.g. Bengaluru, India"
                leftIcon={<MapPin size={16} color={colors.textMuted} strokeWidth={2} />}
                value={draft.location}
                onChangeText={(text) => updateDraft((prev) => ({ ...prev, location: text }))}
              />

              <AppButton
                label="Continue to Skills"
                variant="primary"
                size="lg"
                fullWidth
                onPress={handleNextStep}
                rightIcon={<ArrowRight size={18} color={colors.onPrimary} strokeWidth={2.2} />}
                accessibilityLabel="Continue to skills"
              />
            </AppCard>
          )}

          {/* STEP 3: SKILLS & CAPABILITIES */}
          {draft.step === 3 && (
            <AppCard variant="elevated" padding="lg">
              <AppText variant="h2" color="textPrimary">
                Skills & Capabilities
              </AppText>
              <AppText variant="bodySmall" color="textSecondary" style={styles.stepSubtitle}>
                Select technical, research, creative, and leadership skills you have or are developing.
              </AppText>
              <AppDivider />

              {/* Selected Skills Summary */}
              <AppCard variant="outlined" padding="md" style={styles.selectedBanner}>
                <AppText variant="label" color="textPrimary" style={styles.selectedBannerHeading}>
                  {`Selected Skills (${draft.skills.length})`}
                </AppText>
                {draft.skills.length === 0 ? (
                  <AppText variant="bodySmall" color="textSecondary">
                    No skills selected yet. Tap skills below or add a custom one.
                  </AppText>
                ) : (
                  <View style={styles.wrapChipBox}>
                    {draft.skills.map((skill) => (
                      <Pressable
                        key={skill}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${skill}`}
                        style={styles.selectedRemovableChip}
                        onPress={() => handleToggleSkill(skill)}
                      >
                        <AppText variant="caption" color="onPrimary">
                          {skill}
                        </AppText>
                        <X size={12} color={colors.onPrimary} strokeWidth={2.4} />
                      </Pressable>
                    ))}
                  </View>
                )}
                {errors.skills ? (
                  <AppText accessibilityRole="alert" variant="caption" color="danger" style={styles.errorMarginTop}>
                    {errors.skills}
                  </AppText>
                ) : null}
              </AppCard>

              {/* Custom Skill Add */}
              <View style={styles.customAddRow}>
                <View style={styles.flexOne}>
                  <AppInput
                    placeholder="Add custom skill (e.g. Next.js, Rust)..."
                    value={customSkillInput}
                    onChangeText={setCustomSkillInput}
                    onSubmitEditing={handleAddCustomSkill}
                    containerStyle={styles.zeroMarginBottom}
                  />
                </View>
                <AppButton
                  label="Add"
                  variant="secondary"
                  size="md"
                  leftIcon={<Plus size={15} color={colors.textPrimary} strokeWidth={2.2} />}
                  onPress={handleAddCustomSkill}
                />
              </View>

              {/* Category Tabs */}
              <AppText variant="label" color="textSecondary" style={styles.sectionSubLabel}>
                Categories
              </AppText>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                {SKILL_CATEGORIES.map((cat) => {
                  const active = activeSkillCategory === cat.id;
                  const CategoryIcon = getSkillCategoryIcon(cat.id);
                  return (
                    <Pressable
                      key={cat.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={[styles.categoryTab, active && styles.categoryTabActive]}
                      onPress={() => setActiveSkillCategory(cat.id)}
                    >
                      <CategoryIcon
                        size={14}
                        color={active ? colors.onPrimary : colors.textSecondary}
                        strokeWidth={2}
                      />
                      <AppText variant="caption" color={active ? 'onPrimary' : 'textSecondary'}>
                        {cat.name}
                      </AppText>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* Category Skills */}
              <View style={styles.skillsGrid}>
                {SKILL_CATEGORIES.find((c) => c.id === activeSkillCategory)?.skills.map((skill) => {
                  const isSelected = draft.skills.includes(skill);
                  return (
                    <Pressable
                      key={skill}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      style={[styles.selectableChip, isSelected && styles.selectableChipActive]}
                      onPress={() => handleToggleSkill(skill)}
                    >
                      {isSelected ? (
                        <Check size={13} color={colors.onPrimary} strokeWidth={2.4} />
                      ) : (
                        <Plus size={13} color={colors.textSecondary} strokeWidth={2} />
                      )}
                      <AppText variant="caption" color={isSelected ? 'onPrimary' : 'textPrimary'}>
                        {skill}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>

              <AppButton
                label="Continue to Interests"
                variant="primary"
                size="lg"
                fullWidth
                onPress={handleNextStep}
                rightIcon={<ArrowRight size={18} color={colors.onPrimary} strokeWidth={2.2} />}
                accessibilityLabel="Continue to interests"
              />
            </AppCard>
          )}

          {/* STEP 4: INTERESTS & CAREER GOALS */}
          {draft.step === 4 && (
            <AppCard variant="elevated" padding="lg">
              <AppText variant="h2" color="textPrimary">
                Interests & Career Direction
              </AppText>
              <AppText variant="bodySmall" color="textSecondary" style={styles.stepSubtitle}>
                Choose the opportunity types and domains you want to pursue.
              </AppText>
              <AppDivider />

              <View style={styles.fieldGroup}>
                <AppText variant="label" color="textPrimary" style={styles.fieldLabel}>
                  Opportunity Types
                </AppText>
                <View style={styles.wrapChipBox}>
                  {OPPORTUNITY_INTERESTS.map((opp) => {
                    const isSelected = draft.interests.includes(opp);
                    return (
                      <Pressable
                        key={opp}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isSelected }}
                        style={[styles.selectableChip, isSelected && styles.selectableChipActive]}
                        onPress={() => handleToggleInterest(opp)}
                      >
                        {isSelected ? (
                          <Check size={13} color={colors.onPrimary} strokeWidth={2.4} />
                        ) : (
                          <Plus size={13} color={colors.textSecondary} strokeWidth={2} />
                        )}
                        <AppText variant="caption" color={isSelected ? 'onPrimary' : 'textPrimary'}>
                          {opp}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <AppText variant="label" color="textPrimary" style={styles.fieldLabel}>
                  Career & Research Focus Areas
                </AppText>
                <View style={styles.wrapChipBox}>
                  {CAREER_FOCUS_OPTIONS.map((career) => {
                    const isSelected = draft.careerInterests.includes(career);
                    return (
                      <Pressable
                        key={career}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isSelected }}
                        style={[styles.selectableChip, isSelected && styles.selectableChipActive]}
                        onPress={() => handleToggleCareerFocus(career)}
                      >
                        {isSelected ? (
                          <Check size={13} color={colors.onPrimary} strokeWidth={2.4} />
                        ) : (
                          <Plus size={13} color={colors.textSecondary} strokeWidth={2} />
                        )}
                        <AppText variant="caption" color={isSelected ? 'onPrimary' : 'textPrimary'}>
                          {career}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.customAddRow}>
                <View style={styles.flexOne}>
                  <AppInput
                    placeholder="Add custom interest (e.g. Quantum Computing)..."
                    value={customInterestInput}
                    onChangeText={setCustomInterestInput}
                    onSubmitEditing={handleAddCustomInterest}
                    containerStyle={styles.zeroMarginBottom}
                  />
                </View>
                <AppButton
                  label="Add"
                  variant="secondary"
                  size="md"
                  leftIcon={<Plus size={15} color={colors.textPrimary} strokeWidth={2.2} />}
                  onPress={handleAddCustomInterest}
                />
              </View>

              {errors.interests ? (
                <AppText accessibilityRole="alert" variant="caption" color="danger" style={styles.errorMarginBottom}>
                  {errors.interests}
                </AppText>
              ) : null}

              <AppButton
                label="Continue to Preferences"
                variant="primary"
                size="lg"
                fullWidth
                onPress={handleNextStep}
                rightIcon={<ArrowRight size={18} color={colors.onPrimary} strokeWidth={2.2} />}
                accessibilityLabel="Continue to preferences"
              />
            </AppCard>
          )}

          {/* STEP 5: DISCOVERY PREFERENCES */}
          {draft.step === 5 && (
            <AppCard variant="elevated" padding="lg">
              <AppText variant="h2" color="textPrimary">
                Discovery Preferences
              </AppText>
              <AppText variant="bodySmall" color="textSecondary" style={styles.stepSubtitle}>
                Choose participation formats and location preferences that fit your schedule.
              </AppText>
              <AppDivider />

              <View style={styles.fieldGroup}>
                <AppText variant="label" color="textPrimary" style={styles.fieldLabel}>
                  Preferred Formats / Work Modes
                </AppText>
                <View style={styles.modeCardsStack}>
                  {OPPORTUNITY_MODES.map((modeItem) => {
                    const isSelected = draft.preferredModes.includes(modeItem.id);
                    const ModeIcon = getModeIcon(modeItem.id);
                    return (
                      <Pressable
                        key={modeItem.id}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isSelected }}
                        style={[styles.modeCard, isSelected && styles.modeCardActive]}
                        onPress={() => handleToggleMode(modeItem.id)}
                      >
                        <View style={styles.modeCardHeader}>
                          <View style={styles.modeTitleRow}>
                            <ModeIcon
                              size={16}
                              color={isSelected ? colors.primary : colors.textSecondary}
                              strokeWidth={2}
                            />
                            <AppText variant="label" color="textPrimary">
                              {modeItem.label}
                            </AppText>
                          </View>
                          {isSelected ? (
                            <CheckCircle2 size={18} color={colors.primary} strokeWidth={2.2} />
                          ) : (
                            <Circle size={18} color={colors.borderStrong} strokeWidth={2} />
                          )}
                        </View>
                        <AppText variant="bodySmall" color="textSecondary" style={styles.modeCardDesc}>
                          {modeItem.description}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <AppText variant="label" color="textPrimary" style={styles.fieldLabel}>
                  Location Preference
                </AppText>
                <View style={styles.modeCardsStack}>
                  {LOCATION_PREFERENCES.map((loc) => {
                    const isSelected = draft.locationPreference === loc;
                    return (
                      <Pressable
                        key={loc}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isSelected }}
                        style={[styles.locPrefItem, isSelected && styles.locPrefItemActive]}
                        onPress={() =>
                          updateDraft((prev) => ({
                            ...prev,
                            locationPreference: prev.locationPreference === loc ? '' : loc
                          }))
                        }
                      >
                        {isSelected ? (
                          <CheckCircle2 size={17} color={colors.primary} strokeWidth={2.2} />
                        ) : (
                          <Circle size={17} color={colors.borderStrong} strokeWidth={2} />
                        )}
                        <AppText
                          variant="bodySmall"
                          color={isSelected ? 'primary' : 'textPrimary'}
                          style={styles.flexOne}
                        >
                          {loc}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <AppButton
                label="Continue to Goals & Bio"
                variant="primary"
                size="lg"
                fullWidth
                onPress={handleNextStep}
                rightIcon={<ArrowRight size={18} color={colors.onPrimary} strokeWidth={2.2} />}
                accessibilityLabel="Continue to goals"
              />
            </AppCard>
          )}

          {/* STEP 6: GOALS & BIO */}
          {draft.step === 6 && (
            <AppCard variant="elevated" padding="lg">
              <AppText variant="h2" color="textPrimary">
                Learning Goals & Bio
              </AppText>
              <AppText variant="bodySmall" color="textSecondary" style={styles.stepSubtitle}>
                Define what you want to accomplish in the next 6–12 months and add a short bio.
              </AppText>
              <AppDivider />

              <View style={styles.fieldGroup}>
                <AppText variant="label" color="textPrimary" style={styles.fieldLabel}>
                  What do you want to achieve?
                </AppText>
                <View style={styles.wrapChipBox}>
                  {LEARNING_GOAL_SUGGESTIONS.map((goal) => {
                    const isSelected = draft.learningGoals.includes(goal);
                    return (
                      <Pressable
                        key={goal}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isSelected }}
                        style={[styles.selectableChip, isSelected && styles.selectableChipActive]}
                        onPress={() => handleToggleLearningGoal(goal)}
                      >
                        {isSelected ? (
                          <Check size={13} color={colors.onPrimary} strokeWidth={2.4} />
                        ) : (
                          <Plus size={13} color={colors.textSecondary} strokeWidth={2} />
                        )}
                        <AppText variant="caption" color={isSelected ? 'onPrimary' : 'textPrimary'}>
                          {goal}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <View style={styles.bioHeaderRow}>
                  <AppText variant="label" color="textPrimary">
                    Short Bio / About You
                  </AppText>
                  <AppText variant="caption" color="textMuted">
                    {`${draft.bio.length} / 500`}
                  </AppText>
                </View>
                <AppInput
                  multiline
                  numberOfLines={4}
                  maxLength={500}
                  textAlignVertical="top"
                  placeholder="Share your academic passions, research ambitions, or personal projects..."
                  value={draft.bio}
                  onChangeText={(text) => updateDraft((prev) => ({ ...prev, bio: text }))}
                  error={errors.bio}
                  inputWrapperStyle={styles.textAreaWrapper}
                  style={styles.textAreaInput}
                />
              </View>

              <AppButton
                label="Review & Confirm"
                variant="primary"
                size="lg"
                fullWidth
                onPress={handleNextStep}
                rightIcon={<ArrowRight size={18} color={colors.onPrimary} strokeWidth={2.2} />}
                accessibilityLabel="Review and confirm"
              />
            </AppCard>
          )}

          {/* STEP 7: REVIEW & CONFIRMATION */}
          {draft.step === 7 && (
            <View style={styles.stepWrap}>
              <AppCard variant="elevated" padding="lg">
                <AppText variant="h2" color="textPrimary">
                  Review & Confirm Setup
                </AppText>
                <AppText variant="bodySmall" color="textSecondary" style={styles.stepSubtitle}>
                  Review your academic identity and preferences. Tap Edit on any section to make changes.
                </AppText>
                <AppDivider />

                {submitError ? (
                  <AppCard variant="outlined" padding="md" style={styles.submitErrorBanner}>
                    <View style={styles.errorBannerRow} accessibilityRole="alert">
                      <AlertCircle size={18} color={colors.danger} strokeWidth={2} />
                      <AppText variant="bodySmall" color="danger" style={styles.flexOne}>
                        {submitError}
                      </AppText>
                    </View>
                  </AppCard>
                ) : null}

                {/* Summary 1: Academic Identity */}
                <AppCard variant="outlined" padding="md" style={styles.summaryCard}>
                  <View style={styles.summaryCardHeader}>
                    <View style={styles.summaryTitleRow}>
                      <GraduationCap size={16} color={colors.primary} strokeWidth={2} />
                      <AppText variant="label" color="textPrimary">
                        Academic Identity
                      </AppText>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Edit academic identity"
                      onPress={() => jumpToStep(2)}
                      style={styles.inlineActionBtn}
                    >
                      <Edit3 size={13} color={colors.primary} strokeWidth={2} />
                      <AppText variant="caption" color="primary">
                        Edit
                      </AppText>
                    </Pressable>
                  </View>
                  <View style={styles.summaryRow}>
                    <AppText variant="caption" color="textSecondary" style={styles.summaryLabel}>
                      Institution
                    </AppText>
                    <AppText variant="bodySmall" color="textPrimary" style={styles.summaryValue}>
                      {draft.institutionName || 'Not specified'}
                    </AppText>
                  </View>
                  <View style={styles.summaryRow}>
                    <AppText variant="caption" color="textSecondary" style={styles.summaryLabel}>
                      Degree & Dept
                    </AppText>
                    <AppText variant="bodySmall" color="textPrimary" style={styles.summaryValue}>
                      {`${draft.degree || '—'} in ${draft.department || '—'}`}
                    </AppText>
                  </View>
                  <View style={styles.summaryRow}>
                    <AppText variant="caption" color="textSecondary" style={styles.summaryLabel}>
                      Stage / Year
                    </AppText>
                    <AppText variant="bodySmall" color="textPrimary" style={styles.summaryValue}>
                      {`${draft.academicYear || 'Not specified'}${draft.graduationYear ? ` (Class of ${draft.graduationYear})` : ''}`}
                    </AppText>
                  </View>
                  {draft.location ? (
                    <View style={styles.summaryRow}>
                      <AppText variant="caption" color="textSecondary" style={styles.summaryLabel}>
                        Location
                      </AppText>
                      <AppText variant="bodySmall" color="textPrimary" style={styles.summaryValue}>
                        {draft.location}
                      </AppText>
                    </View>
                  ) : null}
                </AppCard>

                {/* Summary 2: Skills */}
                <AppCard variant="outlined" padding="md" style={styles.summaryCard}>
                  <View style={styles.summaryCardHeader}>
                    <View style={styles.summaryTitleRow}>
                      <Sparkles size={16} color={colors.primary} strokeWidth={2} />
                      <AppText variant="label" color="textPrimary">
                        {`Skills (${draft.skills.length})`}
                      </AppText>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Edit skills"
                      onPress={() => jumpToStep(3)}
                      style={styles.inlineActionBtn}
                    >
                      <Edit3 size={13} color={colors.primary} strokeWidth={2} />
                      <AppText variant="caption" color="primary">
                        Edit
                      </AppText>
                    </Pressable>
                  </View>
                  <View style={styles.wrapChipBox}>
                    {draft.skills.map((s) => (
                      <AppBadge key={s} label={s} variant="neutral" size="sm" />
                    ))}
                  </View>
                </AppCard>

                {/* Summary 3: Interests */}
                <AppCard variant="outlined" padding="md" style={styles.summaryCard}>
                  <View style={styles.summaryCardHeader}>
                    <View style={styles.summaryTitleRow}>
                      <Briefcase size={16} color={colors.primary} strokeWidth={2} />
                      <AppText variant="label" color="textPrimary">
                        Interests & Focus
                      </AppText>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Edit interests"
                      onPress={() => jumpToStep(4)}
                      style={styles.inlineActionBtn}
                    >
                      <Edit3 size={13} color={colors.primary} strokeWidth={2} />
                      <AppText variant="caption" color="primary">
                        Edit
                      </AppText>
                    </Pressable>
                  </View>
                  <View style={styles.wrapChipBox}>
                    {draft.interests.map((i) => (
                      <AppBadge key={i} label={i} variant="secondary" size="sm" />
                    ))}
                    {draft.careerInterests.map((c) => (
                      <AppBadge key={c} label={c} variant="neutral" size="sm" />
                    ))}
                  </View>
                </AppCard>

                {/* Summary 4: Preferences & Bio */}
                <AppCard variant="outlined" padding="md" style={styles.summaryCardLast}>
                  <View style={styles.summaryCardHeader}>
                    <View style={styles.summaryTitleRow}>
                      <SlidersHorizontal size={16} color={colors.primary} strokeWidth={2} />
                      <AppText variant="label" color="textPrimary">
                        Preferences & Bio
                      </AppText>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Edit preferences and bio"
                      onPress={() => jumpToStep(6)}
                      style={styles.inlineActionBtn}
                    >
                      <Edit3 size={13} color={colors.primary} strokeWidth={2} />
                      <AppText variant="caption" color="primary">
                        Edit
                      </AppText>
                    </Pressable>
                  </View>
                  <View style={styles.summaryRow}>
                    <AppText variant="caption" color="textSecondary" style={styles.summaryLabel}>
                      Preferred Modes
                    </AppText>
                    <AppText variant="bodySmall" color="textPrimary" style={styles.summaryValue}>
                      {draft.preferredModes.join(', ') || 'Any'}
                    </AppText>
                  </View>
                  {draft.bio ? (
                    <AppText variant="bodySmall" color="textSecondary" style={styles.summaryBio}>
                      {`"${draft.bio}"`}
                    </AppText>
                  ) : null}
                </AppCard>

                <View style={styles.finishBtnWrap}>
                  <AppButton
                    label={submitting ? 'Saving Your Profile...' : 'Finish Setup & Start Discovering'}
                    variant="primary"
                    size="lg"
                    fullWidth
                    loading={submitting}
                    disabled={submitting}
                    onPress={handleSubmitProfile}
                    rightIcon={
                      !submitting ? (
                        <ArrowRight size={18} color={colors.onPrimary} strokeWidth={2.2} />
                      ) : undefined
                    }
                    accessibilityLabel="Complete setup and explore opportunities"
                  />
                </View>
              </AppCard>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background
  },
  flexOne: {
    flex: 1
  },
  loadingWrap: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.s24
  },
  loadingCard: {
    alignItems: 'center'
  },
  skeletonSpacer: {
    marginTop: spacing.s12
  },
  loadingLabel: {
    marginTop: spacing.s16
  },
  header: {
    paddingHorizontal: spacing.s20,
    paddingTop: spacing.s12,
    paddingBottom: spacing.s12,
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.border
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.s12
  },
  brandMark: {
    width: sizes.minTouchTarget,
    height: sizes.minTouchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center'
  },
  brandCenter: {
    alignItems: 'center'
  },
  signOutBtn: {
    minHeight: sizes.minTouchTarget,
    paddingHorizontal: spacing.s12,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s4
  },
  signOutBtnPressed: {
    backgroundColor: colors.dangerSurface
  },
  progressContainer: {
    gap: spacing.s4
  },
  progressMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  progressStepLabel: {
    fontWeight: '600'
  },
  progressBarTrack: {
    height: 6,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.pill,
    overflow: 'hidden'
  },
  progressBarFill: {
    height: 6,
    backgroundColor: colors.primary,
    borderRadius: radius.pill
  },
  contentScroll: {
    flex: 1
  },
  scrollContent: {
    padding: spacing.s20,
    paddingBottom: spacing.s48
  },
  stepWrap: {
    gap: spacing.s16
  },
  heroCard: {
    alignItems: 'center'
  },
  heroBadgeRow: {
    marginBottom: spacing.s12
  },
  heroIconRing: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.s12
  },
  heroTitle: {
    textAlign: 'center',
    marginBottom: spacing.s8
  },
  heroSubtitle: {
    textAlign: 'center'
  },
  valueList: {
    gap: spacing.s12
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.s12
  },
  valueIconBox: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center'
  },
  valueCopy: {
    flex: 1
  },
  valueDesc: {
    marginTop: spacing.s4
  },
  stepSubtitle: {
    marginTop: spacing.s4
  },
  fieldGroup: {
    marginBottom: spacing.s16
  },
  fieldLabel: {
    marginBottom: spacing.s8
  },
  compactInputContainer: {
    marginBottom: spacing.s8
  },
  selectedInstCard: {
    backgroundColor: colors.secondary,
    borderColor: colors.primaryLight,
    marginTop: spacing.s4
  },
  selectedInstRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s12
  },
  selectedInstName: {
    marginTop: spacing.s4
  },
  inlineActionBtn: {
    minHeight: sizes.minTouchTarget,
    paddingHorizontal: spacing.s8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s4
  },
  instDropdown: {
    maxHeight: 190,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    marginTop: spacing.s4
  },
  dropdownLoader: {
    padding: spacing.s8
  },
  instDropdownItem: {
    paddingHorizontal: spacing.s12,
    paddingVertical: spacing.s12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border
  },
  instDropdownItemPressed: {
    backgroundColor: colors.surfaceAlt
  },
  customInstBtn: {
    minHeight: sizes.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s4,
    marginTop: spacing.s4
  },
  customInstText: {
    fontWeight: '600'
  },
  chipRow: {
    gap: spacing.s8,
    paddingBottom: spacing.s16
  },
  chipRowNoMargin: {
    gap: spacing.s8
  },
  chip: {
    minHeight: sizes.minTouchTarget,
    paddingHorizontal: spacing.s16,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center'
  },
  chipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  rowTwoCols: {
    flexDirection: 'row',
    gap: spacing.s12
  },
  colHalf: {
    flex: 1
  },
  selectedBanner: {
    backgroundColor: colors.surfaceAlt,
    marginBottom: spacing.s16
  },
  selectedBannerHeading: {
    marginBottom: spacing.s8
  },
  wrapChipBox: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s8
  },
  selectedRemovableChip: {
    minHeight: 34,
    paddingHorizontal: spacing.s12,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s4
  },
  errorMarginTop: {
    marginTop: spacing.s8
  },
  errorMarginBottom: {
    marginBottom: spacing.s12
  },
  customAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s8,
    marginBottom: spacing.s16
  },
  zeroMarginBottom: {
    marginBottom: 0
  },
  sectionSubLabel: {
    marginBottom: spacing.s8
  },
  categoryTab: {
    minHeight: sizes.minTouchTarget,
    paddingHorizontal: spacing.s12,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s8
  },
  categoryTabActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  skillsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s8,
    marginBottom: spacing.s20
  },
  selectableChip: {
    minHeight: sizes.minTouchTarget,
    paddingHorizontal: spacing.s12,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceAlt,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s4
  },
  selectableChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  modeCardsStack: {
    gap: spacing.s8
  },
  modeCard: {
    padding: spacing.s16,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface
  },
  modeCardActive: {
    backgroundColor: colors.secondary,
    borderColor: colors.primary
  },
  modeCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.s4
  },
  modeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s8
  },
  modeCardDesc: {
    marginTop: spacing.s4
  },
  locPrefItem: {
    minHeight: sizes.minTouchTarget,
    paddingHorizontal: spacing.s12,
    paddingVertical: spacing.s12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s12
  },
  locPrefItemActive: {
    backgroundColor: colors.secondary,
    borderColor: colors.primary
  },
  bioHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.s8
  },
  textAreaWrapper: {
    minHeight: 112,
    alignItems: 'flex-start',
    paddingVertical: spacing.s12
  },
  textAreaInput: {
    minHeight: 88,
    textAlignVertical: 'top'
  },
  submitErrorBanner: {
    backgroundColor: colors.dangerSurface,
    borderColor: colors.danger,
    marginBottom: spacing.s16
  },
  errorBannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s8
  },
  summaryCard: {
    backgroundColor: colors.surfaceAlt,
    marginBottom: spacing.s12
  },
  summaryCardLast: {
    backgroundColor: colors.surfaceAlt,
    marginBottom: spacing.s20
  },
  summaryCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.s8
  },
  summaryTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s8
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.s12,
    marginTop: spacing.s4
  },
  summaryLabel: {
    minWidth: 96
  },
  summaryValue: {
    flex: 1,
    textAlign: 'right'
  },
  summaryBio: {
    marginTop: spacing.s8,
    fontStyle: 'italic'
  },
  finishBtnWrap: {
    marginTop: spacing.s4
  }
});
