import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  BackHandler,
  ActivityIndicator,
  Linking,
  Alert,
  TextInput
} from 'react-native';
import { DiscoveryPostDto, PLATFORM_DISCLAIMER } from '@nxtopp/shared';
import { MobileApi } from '../services/api';
import { VerifiedBadge } from '../components/VerifiedBadge';
import { colors } from '../theme/colors';
import { format } from 'date-fns';
import { StudentNavigation } from '../navigation/types';

interface DiscoveryDetailScreenProps {
  route: { params: { id: string } };
  navigation: StudentNavigation;
}

export const DiscoveryDetailScreen: React.FC<DiscoveryDetailScreenProps> = ({
  route,
  navigation
}) => {
  const { id } = route.params;
  const [post, setPost] = useState<DiscoveryPostDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSaved, setIsSaved] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('INCORRECT_INFO');
  const [reportDesc, setReportDesc] = useState('');

  const fetchDetails = async () => {
    try {
      const res = await MobileApi.getPostById(id);
      if (res.success && res.data) {
        setPost(res.data);
      }
    } catch (e) {
      console.error('Error fetching discovery details:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetails();
  }, [id]);

  useEffect(() => {
    if (!showReportModal) return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setShowReportModal(false);
      return true;
    });
    return () => subscription.remove();
  }, [showReportModal]);

  const handleToggleSave = async () => {
    try {
      if (isSaved) {
        await MobileApi.unsavePost(id);
        setIsSaved(false);
      } else {
        await MobileApi.savePost(id);
        setIsSaved(true);
      }
    } catch (e) {
      Alert.alert('Bookmark', 'Could not update bookmark. Please ensure you are signed in.');
    }
  };

  const handleOpenSource = () => {
    if (post?.sourceUrl) {
      Linking.openURL(post.sourceUrl).catch(() => {
        Alert.alert('Error', 'Unable to open source link in browser');
      });
    }
  };

  const handleSubmitReport = async () => {
    if (!reportDesc.trim()) {
      Alert.alert('Required', 'Please describe the reason for your report.');
      return;
    }
    try {
      const res = await MobileApi.reportPost(id, {
        reason: reportReason,
        description: reportDesc
      });
      if (res.success) {
        Alert.alert('Report Submitted', 'Thank you! Campus ambassadors will review your report.');
        setShowReportModal(false);
        setReportDesc('');
      }
    } catch {
      Alert.alert('Error', 'Failed to submit report. Please try again.');
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.teal} />
        <Text style={styles.loadingText}>Loading opportunity provenance...</Text>
      </View>
    );
  }

  if (!post) {
    return (
      <View style={styles.notFoundContainer}>
        <Text style={styles.notFoundTitle}>Opportunity Not Found</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.backBtnText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      {/* Top Banner */}
      <View style={styles.topBanner}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={styles.detailBackButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.detailBackText}>‹ Back</Text>
        </TouchableOpacity>
        <View style={styles.badgeRow}>
          <View style={styles.typeBadge}>
            <Text style={styles.typeText}>{post.type.replace('_', ' ')}</Text>
          </View>
          {post.mode && (
            <View style={styles.modeBadge}>
              <Text style={styles.modeText}>{post.mode}</Text>
            </View>
          )}
        </View>

        <Text style={styles.title}>{post.title}</Text>
        <Text style={styles.organizer}>Organized by {post.organizer}</Text>
      </View>

      {/* Ambassador Trust Verification Box */}
      {post.verification && (
        <View style={styles.trustBox}>
          <View style={styles.trustHeader}>
            <VerifiedBadge ambassadorName={post.verification.ambassador?.name} size="md" />
            <Text style={styles.verifiedDate}>
              {format(new Date(post.verification.verifiedAt), 'dd MMM yyyy')}
            </Text>
          </View>
          {post.verification.notes && (
            <Text style={styles.trustNotes}>"{post.verification.notes}"</Text>
          )}
        </View>
      )}

      {/* Core Details Grid */}
      <View style={styles.detailsGrid}>
        <View style={styles.gridItem}>
          <Text style={styles.gridLabel}>Application Deadline</Text>
          <Text style={styles.gridValue}>
            {post.deadline ? format(new Date(post.deadline), 'dd MMMM yyyy') : 'Rolling / Open'}
          </Text>
        </View>

        <View style={styles.gridItem}>
          <Text style={styles.gridLabel}>Location / Mode</Text>
          <Text style={styles.gridValue}>{post.location || post.mode || 'Online'}</Text>
        </View>

        {post.eligibility && (
          <View style={[styles.gridItem, styles.gridItemFull]}>
            <Text style={styles.gridLabel}>Eligibility Criteria</Text>
            <Text style={styles.gridValueText}>{post.eligibility}</Text>
          </View>
        )}
      </View>

      {/* Description */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>About this Opportunity</Text>
        <Text style={styles.descriptionText}>{post.description}</Text>
      </View>

      {/* Official Source Provenance Action */}
      <View style={styles.actionCard}>
        <Text style={styles.actionTitle}>Official Source Link</Text>
        <Text style={styles.actionSub}>
          Always verify original terms and submission details on the official host website.
        </Text>
        <TouchableOpacity style={styles.primaryActionBtn} onPress={handleOpenSource}>
          <Text style={styles.primaryActionBtnText}>Visit Official Website ↗</Text>
        </TouchableOpacity>
      </View>

      {/* Secondary Actions */}
      <View style={styles.secondaryActions}>
        <TouchableOpacity style={styles.actionBtn} onPress={handleToggleSave}>
          <Text style={styles.actionBtnText}>{isSaved ? '★ Bookmarked' : '☆ Save to Bookmarks'}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionBtn, styles.reportBtn]}
          onPress={() => setShowReportModal(true)}
        >
          <Text style={styles.reportBtnText}>⚠ Report Post</Text>
        </TouchableOpacity>
      </View>

      {/* Report Modal Area */}
      {showReportModal && (
        <View style={styles.reportModal}>
          <Text style={styles.reportModalTitle}>Report Inaccuracy or Spam</Text>
          <Text style={styles.reportModalSubtitle}>
            Our ambassador moderation team investigates all reports.
          </Text>

          <TextInput
            style={styles.reportInput}
            placeholder="Explain why this post is inaccurate or misleading..."
            placeholderTextColor="#94A3B8"
            multiline
            numberOfLines={4}
            value={reportDesc}
            onChangeText={setReportDesc}
          />

          <View style={styles.modalButtons}>
            <TouchableOpacity
              style={styles.cancelModalBtn}
              onPress={() => setShowReportModal(false)}
            >
              <Text style={styles.cancelModalText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.submitModalBtn} onPress={handleSubmitReport}>
              <Text style={styles.submitModalText}>Submit Report</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Official Disclaimer */}
      <View style={styles.disclaimerBox}>
        <Text style={styles.disclaimerText}>{PLATFORM_DISCLAIMER}</Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC'
  },
  topBanner: {
    backgroundColor: colors.navy,
    paddingTop: 48,
    paddingHorizontal: 20,
    paddingBottom: 24
  },
  detailBackButton: {
    alignSelf: 'flex-start',
    minHeight: 44,
    justifyContent: 'center',
    marginBottom: 4
  },
  detailBackText: {
    color: '#CBD5E1',
    fontSize: 14,
    fontWeight: '700'
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10
  },
  typeBadge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6
  },
  typeText: {
    color: '#2563EB',
    fontWeight: '700',
    fontSize: 11
  },
  modeBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6
  },
  modeText: {
    color: colors.white,
    fontSize: 11,
    fontWeight: '600'
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.white,
    lineHeight: 28,
    marginBottom: 6
  },
  organizer: {
    fontSize: 14,
    color: colors.teal,
    fontWeight: '600'
  },
  trustBox: {
    backgroundColor: '#ECFDF5',
    margin: 16,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#A7F3D0'
  },
  trustHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8
  },
  verifiedDate: {
    fontSize: 11,
    color: '#059669',
    fontWeight: '500'
  },
  trustNotes: {
    fontSize: 12,
    fontStyle: 'italic',
    color: '#065F46',
    lineHeight: 18
  },
  detailsGrid: {
    backgroundColor: colors.white,
    marginHorizontal: 16,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    marginBottom: 16
  },
  gridItem: {
    width: '46%'
  },
  gridItemFull: {
    width: '100%'
  },
  gridLabel: {
    fontSize: 11,
    color: colors.slate,
    fontWeight: '600',
    textTransform: 'uppercase',
    marginBottom: 4
  },
  gridValue: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary
  },
  gridValueText: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18
  },
  section: {
    backgroundColor: colors.white,
    marginHorizontal: 16,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 16
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 8
  },
  descriptionText: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 22
  },
  actionCard: {
    backgroundColor: '#EFF6FF',
    marginHorizontal: 16,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    marginBottom: 16
  },
  actionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E40AF',
    marginBottom: 4
  },
  actionSub: {
    fontSize: 12,
    color: '#3B82F6',
    marginBottom: 12,
    lineHeight: 16
  },
  primaryActionBtn: {
    backgroundColor: '#2563EB',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center'
  },
  primaryActionBtnText: {
    color: colors.white,
    fontWeight: '700',
    fontSize: 14
  },
  secondaryActions: {
    flexDirection: 'row',
    gap: 12,
    marginHorizontal: 16,
    marginBottom: 16
  },
  actionBtn: {
    flex: 1,
    backgroundColor: colors.white,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border
  },
  actionBtnText: {
    color: colors.slateDark,
    fontWeight: '600',
    fontSize: 13
  },
  reportBtn: {
    borderColor: '#FECDD3',
    backgroundColor: '#FFF1F2'
  },
  reportBtnText: {
    color: '#E11D48',
    fontWeight: '600',
    fontSize: 13
  },
  reportModal: {
    backgroundColor: colors.white,
    marginHorizontal: 16,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#FDA4AF',
    marginBottom: 16
  },
  reportModalTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#9F1239',
    marginBottom: 4
  },
  reportModalSubtitle: {
    fontSize: 12,
    color: colors.slate,
    marginBottom: 10
  },
  reportInput: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    padding: 10,
    fontSize: 13,
    color: colors.textPrimary,
    minHeight: 80,
    textAlignVertical: 'top',
    marginBottom: 12
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10
  },
  cancelModalBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8
  },
  cancelModalText: {
    color: colors.slate,
    fontSize: 13,
    fontWeight: '600'
  },
  submitModalBtn: {
    backgroundColor: '#E11D48',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6
  },
  submitModalText: {
    color: colors.white,
    fontSize: 13,
    fontWeight: '700'
  },
  disclaimerBox: {
    marginHorizontal: 16,
    padding: 14,
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    marginBottom: 32
  },
  disclaimerText: {
    fontSize: 11,
    color: colors.slate,
    lineHeight: 16,
    textAlign: 'center'
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40
  },
  loadingText: {
    marginTop: 12,
    color: colors.slate,
    fontSize: 13
  },
  notFoundContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40
  },
  notFoundTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 16
  },
  backBtn: {
    backgroundColor: colors.navy,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8
  },
  backBtnText: {
    color: colors.white,
    fontWeight: '600'
  }
});
