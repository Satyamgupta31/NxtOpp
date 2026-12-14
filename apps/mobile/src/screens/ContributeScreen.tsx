import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  View
} from 'react-native';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Briefcase,
  Calendar,
  CheckCircle2,
  FileText,
  Globe,
  Link2,
  MapPin,
  Send,
  ShieldCheck,
  Users
} from 'lucide-react-native';
import { MobileApi } from '../services/api';
import {
  AppBadge,
  AppButton,
  AppCard,
  AppDivider,
  AppText
} from '../components/ui';
import { AppInput } from '../components/ui/AppInput';
import { colors, radius, sizes, spacing } from '../theme';
import { StudentNavigation } from '../navigation/types';
import { validateContributeForm } from '../services/contributions';

interface ContributeScreenProps {
  navigation: StudentNavigation;
}

const OPPORTUNITY_TYPES = [
  'HACKATHON',
  'FELLOWSHIP',
  'RESEARCH_GRANT',
  'INTERNSHIP',
  'WORKSHOP',
  'CONFERENCE',
  'SCHOLARSHIP'
] as const;

const MODE_OPTIONS = [
  { key: 'ONLINE', label: 'Online', Icon: Globe },
  { key: 'IN_PERSON', label: 'In-Person', Icon: MapPin },
  { key: 'HYBRID', label: 'Hybrid', Icon: Users }
] as const;

function formatTypeLabel(value: string): string {
  return value
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export const ContributeScreen: React.FC<ContributeScreenProps> = ({ navigation }) => {
  const [title, setTitle] = useState('');
  const [organizer, setOrganizer] = useState('');
  const [type, setType] = useState<string>('HACKATHON');
  const [sourceUrl, setSourceUrl] = useState('');
  const [location, setLocation] = useState('');
  const [mode, setMode] = useState<string>('ONLINE');
  const [deadline, setDeadline] = useState('');
  const [eligibility, setEligibility] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');

  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  const resetForm = () => {
    setTitle('');
    setOrganizer('');
    setType('HACKATHON');
    setSourceUrl('');
    setLocation('');
    setMode('ONLINE');
    setDeadline('');
    setEligibility('');
    setDescription('');
    setTags('');
    setValidationErrors({});
    setSubmitError(null);
    setDuplicateWarning(null);
  };

  const clearFieldError = (field: string) => {
    if (submitError) {
      setSubmitError(null);
    }
    if (validationErrors[field]) {
      setValidationErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSubmit = async () => {
    if (submitting) return;

    setSubmitError(null);

    const { isValid, errors, payload } = validateContributeForm({
      title,
      organizer,
      type,
      sourceUrl,
      location,
      mode,
      deadline,
      eligibility,
      description,
      tags
    });

    if (!isValid) {
      setValidationErrors(errors);
      const firstError = Object.values(errors)[0];
      setSubmitError(firstError || 'Please review the highlighted fields before submitting.');
      return;
    }

    setSubmitting(true);
    setDuplicateWarning(null);

    try {
      const res = await MobileApi.submitPost(payload);

      if (res.duplicateWarning?.hasDuplicateWarning) {
        setDuplicateWarning(res.duplicateWarning.warningMessage);
      }

      if (res.success) {
        resetForm();
        setSubmittedSuccess(true);
      } else {
        // Failed submission: preserve user's entered data so they can correct/retry
        setSubmitError(res.error?.message || 'Could not submit opportunity. Please try again.');
      }
    } catch (e: any) {
      // Network error: preserve user's entered data
      setSubmitError(e?.message || 'Network error occurred during submission. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewSubmissions = () => {
    setSubmittedSuccess(false);
    navigation.navigate('Contributions');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Editorial Header */}
          <View style={styles.header}>
            <View style={styles.headerTopRow}>
              <View style={styles.headerTitleWrap}>
                <AppText variant="h1" color="textPrimary">
                  Share an Opportunity
                </AppText>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="View my opportunity submissions"
                onPress={() => navigation.navigate('Contributions')}
                style={({ pressed }) => [
                  styles.mySubmissionsBtn,
                  pressed && styles.mySubmissionsBtnPressed
                ]}
              >
                <AppText variant="label" color="primary">
                  My Contributions
                </AppText>
                <ArrowUpRight size={15} color={colors.primary} strokeWidth={2.2} />
              </Pressable>
            </View>
            <AppText variant="body" color="textSecondary" style={styles.headerSubtitle}>
              Help fellow students discover verified hackathons, fellowships, grants, and internships.
            </AppText>
          </View>

          {/* Compact Submission Guidance */}
          <AppCard variant="outlined" padding="md" style={styles.guidanceCard}>
            <View style={styles.guidanceRow}>
              <View style={styles.guidanceIconWrap}>
                <ShieldCheck size={18} color={colors.primary} strokeWidth={2} />
              </View>
              <View style={styles.guidanceCopy}>
                <AppText variant="label" color="textPrimary">
                  Reviewed before going live
                </AppText>
                <AppText variant="bodySmall" color="textSecondary" style={styles.guidanceText}>
                  Campus Ambassadors verify each submission. Include an official link and clear details to speed up review.
                </AppText>
              </View>
            </View>
          </AppCard>

          {/* Duplicate Candidate Warning */}
          {duplicateWarning ? (
            <AppCard variant="outlined" padding="md" style={styles.warningCard}>
              <View style={styles.guidanceRow}>
                <View style={styles.warningIconWrap}>
                  <AlertTriangle size={18} color={colors.warning} strokeWidth={2} />
                </View>
                <View style={styles.guidanceCopy}>
                  <AppText variant="label" color="warning">
                    Duplicate Candidate Warning
                  </AppText>
                  <AppText variant="bodySmall" color="textPrimary" style={styles.guidanceText}>
                    {duplicateWarning}
                  </AppText>
                </View>
              </View>
            </AppCard>
          ) : null}

          {/* Section 1: Opportunity Basics */}
          <AppCard variant="elevated" padding="lg" style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleRow}>
                <Briefcase size={18} color={colors.primary} strokeWidth={2} />
                <AppText variant="h4" color="textPrimary">
                  Opportunity Basics
                </AppText>
              </View>
              <AppBadge label="Required" variant="primary" size="sm" />
            </View>
            <AppDivider />

            <AppInput
              label="Opportunity Title *"
              placeholder="e.g. Google Summer of Code 2026"
              value={title}
              maxLength={200}
              onChangeText={(text) => {
                setTitle(text);
                clearFieldError('title');
              }}
              error={validationErrors.title}
              helperText="Minimum 5 characters"
              accessibilityLabel="Opportunity Title"
            />

            <View style={styles.fieldGroup}>
              <AppText variant="label" color="textPrimary" style={styles.fieldLabel}>
                Category / Type
              </AppText>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsRow}
              >
                {OPPORTUNITY_TYPES.map((item) => {
                  const selected = type === item;
                  return (
                    <Pressable
                      key={item}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`Select type ${formatTypeLabel(item)}`}
                      onPress={() => setType(item)}
                      style={({ pressed }) => [
                        styles.chip,
                        selected && styles.chipActive,
                        pressed && !selected && styles.chipPressed
                      ]}
                    >
                      <AppText
                        variant="label"
                        color={selected ? 'onPrimary' : 'textSecondary'}
                        numberOfLines={1}
                      >
                        {formatTypeLabel(item)}
                      </AppText>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            <AppInput
              label="Organizing Entity / Company *"
              placeholder="e.g. Google Open Source"
              value={organizer}
              maxLength={150}
              onChangeText={(text) => {
                setOrganizer(text);
                clearFieldError('organizer');
              }}
              error={validationErrors.organizer}
              helperText="Company, university, lab, or community hosting this"
              accessibilityLabel="Organizing Entity or Company"
              containerStyle={styles.lastInputInCard}
            />
          </AppCard>

          {/* Section 2: Opportunity Details */}
          <AppCard variant="elevated" padding="lg" style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleRow}>
                <FileText size={18} color={colors.primary} strokeWidth={2} />
                <AppText variant="h4" color="textPrimary">
                  Opportunity Details
                </AppText>
              </View>
            </View>
            <AppDivider />

            <View style={styles.fieldGroup}>
              <AppText variant="label" color="textPrimary" style={styles.fieldLabel}>
                Participation Mode
              </AppText>
              <View style={styles.modeRow}>
                {MODE_OPTIONS.map(({ key, label, Icon }) => {
                  const selected = mode === key;
                  return (
                    <Pressable
                      key={key}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`Select mode ${label}`}
                      onPress={() => {
                        setMode(key);
                        if (key === 'ONLINE') {
                          clearFieldError('location');
                        }
                      }}
                      style={({ pressed }) => [
                        styles.modeBtn,
                        selected && styles.modeBtnActive,
                        pressed && !selected && styles.chipPressed
                      ]}
                    >
                      <Icon
                        size={15}
                        color={selected ? colors.onPrimary : colors.textSecondary}
                        strokeWidth={2}
                      />
                      <AppText
                        variant="label"
                        color={selected ? 'onPrimary' : 'textSecondary'}
                        numberOfLines={1}
                      >
                        {label}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {(mode === 'IN_PERSON' || mode === 'HYBRID') ? (
              <AppInput
                label="Location / Campus / City *"
                placeholder="e.g. Bangalore, India or San Francisco, CA"
                value={location}
                maxLength={150}
                leftIcon={<MapPin size={16} color={colors.textMuted} strokeWidth={2} />}
                onChangeText={(text) => {
                  setLocation(text);
                  clearFieldError('location');
                }}
                error={validationErrors.location}
                accessibilityLabel="Location, Campus, or City"
              />
            ) : null}

            <AppInput
              label="Description & Key Information *"
              placeholder="Provide key details, perks, stipend, tracks, format, and what makes this opportunity stand out..."
              multiline
              numberOfLines={5}
              textAlignVertical="top"
              maxLength={5000}
              value={description}
              onChangeText={(text) => {
                setDescription(text);
                clearFieldError('description');
              }}
              error={validationErrors.description}
              helperText="Minimum 20 characters"
              inputWrapperStyle={styles.textAreaWrapper}
              style={styles.textAreaInput}
              accessibilityLabel="Description and Key Information"
            />

            <AppInput
              label="Eligibility Criteria"
              placeholder="e.g. Open to enrolled undergraduate STEM students"
              value={eligibility}
              maxLength={1000}
              onChangeText={(text) => {
                setEligibility(text);
                clearFieldError('eligibility');
              }}
              error={validationErrors.eligibility}
              helperText="Optional — who can apply or participate"
              accessibilityLabel="Eligibility Criteria"
            />

            <AppInput
              label="Tags (comma-separated)"
              placeholder="AI, Python, Hackathon, Open Source"
              value={tags}
              onChangeText={(text) => {
                setTags(text);
                if (submitError) setSubmitError(null);
              }}
              helperText="Optional — helps students find this in Explore"
              accessibilityLabel="Tags comma separated"
              containerStyle={styles.lastInputInCard}
            />
          </AppCard>

          {/* Section 3: Application Information */}
          <AppCard variant="elevated" padding="lg" style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleRow}>
                <Link2 size={18} color={colors.primary} strokeWidth={2} />
                <AppText variant="h4" color="textPrimary">
                  Application Information
                </AppText>
              </View>
            </View>
            <AppDivider />

            <AppInput
              label="Official Primary Source URL *"
              placeholder="https://..."
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              leftIcon={<Link2 size={16} color={colors.textMuted} strokeWidth={2} />}
              value={sourceUrl}
              onChangeText={(text) => {
                setSourceUrl(text);
                clearFieldError('sourceUrl');
              }}
              error={validationErrors.sourceUrl}
              helperText="Direct official page or application portal (https:// or http://)"
              accessibilityLabel="Official Primary Source URL"
            />

            <AppInput
              label="Application Deadline (YYYY-MM-DD)"
              placeholder="e.g. 2026-12-31"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="numbers-and-punctuation"
              leftIcon={<Calendar size={16} color={colors.textMuted} strokeWidth={2} />}
              value={deadline}
              onChangeText={(text) => {
                setDeadline(text);
                clearFieldError('deadline');
              }}
              error={validationErrors.deadline}
              helperText="Optional — leave blank for rolling or ongoing opportunities"
              accessibilityLabel="Application Deadline in YYYY-MM-DD format"
              containerStyle={styles.lastInputInCard}
            />
          </AppCard>

          {/* Inline Submission Error Banner */}
          {submitError ? (
            <AppCard
              variant="outlined"
              padding="md"
              style={styles.errorBanner}
            >
              <View style={styles.guidanceRow} accessibilityRole="alert">
                <AlertCircle size={18} color={colors.danger} strokeWidth={2} />
                <AppText variant="bodySmall" color="danger" style={styles.errorBannerText}>
                  {submitError}
                </AppText>
              </View>
            </AppCard>
          ) : null}

          {/* Submit CTA */}
          <View style={styles.submitWrap}>
            <AppButton
              label={submitting ? 'Submitting for Review...' : 'Submit for Verification'}
              variant="primary"
              size="lg"
              fullWidth
              loading={submitting}
              disabled={submitting}
              onPress={handleSubmit}
              rightIcon={
                !submitting ? <Send size={17} color={colors.onPrimary} strokeWidth={2} /> : undefined
              }
              accessibilityLabel="Submit opportunity for ambassador verification"
            />
            <AppText variant="caption" color="textMuted" style={styles.submitFootnote}>
              Your submission will appear under My Contributions while awaiting review.
            </AppText>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Lightweight Submission Receipt Modal */}
      <Modal
        visible={submittedSuccess}
        transparent
        animationType="fade"
        onRequestClose={() => setSubmittedSuccess(false)}
      >
        <View style={styles.modalOverlay}>
          <AppCard variant="elevated" padding="lg" style={styles.successModalCard}>
            <View style={styles.successIconRing}>
              <CheckCircle2 size={28} color={colors.success} strokeWidth={2.2} />
            </View>
            <AppText variant="h3" color="textPrimary" style={styles.successTitle}>
              Submitted for Review
            </AppText>
            <AppText variant="body" color="textSecondary" style={styles.successBody}>
              Your opportunity has been queued for Campus Ambassador verification. Track its status anytime in My Contributions.
            </AppText>
            <View style={styles.successActions}>
              <AppButton
                label="View My Contributions"
                variant="primary"
                size="md"
                fullWidth
                onPress={handleViewSubmissions}
              />
              <AppButton
                label="Share Another Opportunity"
                variant="outline"
                size="md"
                fullWidth
                onPress={() => setSubmittedSuccess(false)}
              />
            </View>
          </AppCard>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background
  },
  keyboardContainer: {
    flex: 1
  },
  container: {
    flex: 1
  },
  scrollContent: {
    paddingHorizontal: spacing.s20,
    paddingTop: spacing.s16,
    paddingBottom: spacing.s64 + spacing.s32
  },
  header: {
    marginBottom: spacing.s16
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.s12
  },
  headerTitleWrap: {
    flex: 1
  },
  headerSubtitle: {
    marginTop: spacing.s8
  },
  mySubmissionsBtn: {
    minHeight: sizes.minTouchTarget,
    paddingHorizontal: spacing.s12,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s4
  },
  mySubmissionsBtnPressed: {
    backgroundColor: colors.surfaceAlt
  },
  guidanceCard: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.border,
    marginBottom: spacing.s16
  },
  guidanceRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.s12
  },
  guidanceIconWrap: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center'
  },
  guidanceCopy: {
    flex: 1
  },
  guidanceText: {
    marginTop: spacing.s4
  },
  warningCard: {
    backgroundColor: colors.warningSurface,
    borderColor: colors.warning,
    marginBottom: spacing.s16
  },
  warningIconWrap: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center'
  },
  sectionCard: {
    marginBottom: spacing.s16
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.s8
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s8
  },
  fieldGroup: {
    marginBottom: spacing.s16
  },
  fieldLabel: {
    marginBottom: spacing.s8
  },
  chipsRow: {
    gap: spacing.s8,
    paddingVertical: spacing.s4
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
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  chipPressed: {
    backgroundColor: colors.surfaceMuted
  },
  modeRow: {
    flexDirection: 'row',
    gap: spacing.s8
  },
  modeBtn: {
    flex: 1,
    minHeight: sizes.minTouchTarget,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceAlt,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s4,
    paddingHorizontal: spacing.s8
  },
  modeBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  textAreaWrapper: {
    minHeight: 124,
    alignItems: 'flex-start',
    paddingVertical: spacing.s12
  },
  textAreaInput: {
    minHeight: 100,
    textAlignVertical: 'top'
  },
  lastInputInCard: {
    marginBottom: 0
  },
  errorBanner: {
    backgroundColor: colors.dangerSurface,
    borderColor: colors.danger,
    marginBottom: spacing.s16
  },
  errorBannerText: {
    flex: 1
  },
  submitWrap: {
    marginTop: spacing.s4,
    gap: spacing.s8
  },
  submitFootnote: {
    textAlign: 'center'
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.s24
  },
  successModalCard: {
    width: '100%',
    maxWidth: 400,
    alignItems: 'center'
  },
  successIconRing: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.successSurface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.s12
  },
  successTitle: {
    textAlign: 'center',
    marginBottom: spacing.s8
  },
  successBody: {
    textAlign: 'center',
    marginBottom: spacing.s20
  },
  successActions: {
    width: '100%',
    gap: spacing.s12
  }
});
