import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  BackHandler,
  ActivityIndicator,
  RefreshControl,
  Alert,
  TextInput
} from 'react-native';
import { DiscoveryPostDto, PostStatus } from '@nxtopp/shared';
import { MobileApi } from '../services/api';
import { colors } from '../theme/colors';
import { format } from 'date-fns';
import { StudentNavigation } from '../navigation/types';

interface ContributionsScreenProps {
  navigation: StudentNavigation;
}

export const ContributionsScreen: React.FC<ContributionsScreenProps> = ({ navigation }) => {
  const [submissions, setSubmissions] = useState<DiscoveryPostDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [editingPost, setEditingPost] = useState<DiscoveryPostDto | null>(null);
  const [editDesc, setEditDesc] = useState('');

  const fetchSubmissions = async () => {
    try {
      const res = await MobileApi.getMySubmissions();
      if (res.success && res.data) {
        setSubmissions(res.data);
      }
    } catch (e) {
      console.error('Error fetching submissions:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchSubmissions();
  }, []);

  useEffect(() => {
    if (!editingPost) return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setEditingPost(null);
      return true;
    });
    return () => subscription.remove();
  }, [editingPost]);

  const handleResubmit = async () => {
    if (!editingPost || !editDesc.trim()) return;
    try {
      const res = await MobileApi.updatePost(editingPost.id, {
        description: editDesc.trim()
      });
      if (res.success) {
        Alert.alert('Resubmitted', 'Your revised discovery has been sent back to the Ambassador Review queue.');
        setEditingPost(null);
        fetchSubmissions();
      }
    } catch {
      Alert.alert('Error', 'Failed to resubmit changes.');
    }
  };

  const renderStatusBadge = (status: PostStatus | string) => {
    let bg = '#F1F5F9';
    let text = '#475569';

    if (status === 'APPROVED') {
      bg = '#ECFDF5';
      text = '#047857';
    } else if (status === 'PENDING_REVIEW') {
      bg = '#FEF3C7';
      text = '#92400E';
    } else if (status === 'CHANGES_REQUESTED') {
      bg = '#EFF6FF';
      text = '#1D4ED8';
    } else if (status === 'REJECTED') {
      bg = '#FFF1F2';
      text = '#BE123C';
    }

    return (
      <View style={[styles.statusBadge, { backgroundColor: bg }]}>
        <Text style={[styles.statusText, { color: text }]}>{status.replace('_', ' ')}</Text>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Back to previous screen"
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Contributions</Text>
        <Text style={styles.headerSubtitle}>
          Track review progress of opportunities you have submitted.
        </Text>
      </View>

      {/* Editing Modal Box */}
      {editingPost && (
        <View style={styles.editBox}>
          <Text style={styles.editTitle}>Resubmit Revision: {editingPost.title}</Text>
          <Text style={styles.editSub}>Update details based on ambassador feedback:</Text>
          <TextInput
            style={styles.editInput}
            multiline
            numberOfLines={4}
            value={editDesc}
            onChangeText={setEditDesc}
          />
          <View style={styles.editActions}>
            <TouchableOpacity style={styles.editCancelBtn} onPress={() => setEditingPost(null)}>
              <Text style={styles.editCancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.editSaveBtn} onPress={handleResubmit}>
              <Text style={styles.editSaveText}>Resubmit for Review</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.teal} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchSubmissions(); }} />
          }
        >
          {submissions.map((item) => (
            <View key={item.id} style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.typeText}>{item.type.replace('_', ' ')}</Text>
                {renderStatusBadge(item.status)}
              </View>

              <Text style={styles.postTitle}>{item.title}</Text>
              <Text style={styles.organizerText}>by {item.organizer}</Text>
              <Text style={styles.descText} numberOfLines={2}>{item.description}</Text>

              <View style={styles.cardFooter}>
                <Text style={styles.dateText}>
                  Submitted {format(new Date(item.createdAt), 'dd MMM yyyy')}
                </Text>

                {item.status === 'CHANGES_REQUESTED' && (
                  <TouchableOpacity
                    style={styles.editBtn}
                    onPress={() => {
                      setEditingPost(item);
                      setEditDesc(item.description);
                    }}
                  >
                    <Text style={styles.editBtnText}>Edit & Resubmit</Text>
                  </TouchableOpacity>
                )}

                {item.status === 'APPROVED' && (
                  <TouchableOpacity
                    style={styles.viewBtn}
                    onPress={() => navigation.navigate('DiscoveryDetail', { id: item.id })}
                  >
                    <Text style={styles.viewBtnText}>View Live ↗</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ))}

          {submissions.length === 0 && (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>No Submissions Yet</Text>
              <Text style={styles.emptyText}>
                You haven't submitted any opportunities yet. Share one via the Contribute tab!
              </Text>
            </View>
          )}
        </ScrollView>
      )}
    </View>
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
  backButton: {
    minHeight: 44,
    alignSelf: 'flex-start',
    justifyContent: 'center',
    marginBottom: 4
  },
  backText: {
    color: '#CBD5E1',
    fontSize: 14,
    fontWeight: '700'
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
  listContent: {
    padding: 16
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8
  },
  typeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563EB',
    textTransform: 'uppercase'
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700'
  },
  postTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 4
  },
  organizerText: {
    fontSize: 13,
    color: colors.teal,
    fontWeight: '600',
    marginBottom: 6
  },
  descText: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
    marginBottom: 12
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10
  },
  dateText: {
    fontSize: 11,
    color: colors.textMuted
  },
  editBtn: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#BFDBFE'
  },
  editBtnText: {
    color: '#1D4ED8',
    fontSize: 12,
    fontWeight: '700'
  },
  viewBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  viewBtnText: {
    color: colors.teal,
    fontSize: 12,
    fontWeight: '700'
  },
  editBox: {
    backgroundColor: '#EFF6FF',
    margin: 16,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#BFDBFE'
  },
  editTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E40AF',
    marginBottom: 4
  },
  editSub: {
    fontSize: 12,
    color: '#3B82F6',
    marginBottom: 10
  },
  editInput: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#93C5FD',
    borderRadius: 8,
    padding: 10,
    fontSize: 13,
    color: colors.textPrimary,
    minHeight: 70,
    textAlignVertical: 'top',
    marginBottom: 12
  },
  editActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10
  },
  editCancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8
  },
  editCancelText: {
    color: colors.slate,
    fontWeight: '600',
    fontSize: 13
  },
  editSaveBtn: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 6
  },
  editSaveText: {
    color: colors.white,
    fontWeight: '700',
    fontSize: 13
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center'
  },
  emptyState: {
    padding: 40,
    alignItems: 'center'
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 8
  },
  emptyText: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18
  }
});

