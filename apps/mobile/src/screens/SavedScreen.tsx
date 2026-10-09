import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity
} from 'react-native';
import { DiscoveryPostDto } from '@nxtopp/shared';
import { MobileApi } from '../services/api';
import { DiscoveryCard } from '../components/DiscoveryCard';
import { colors } from '../theme/colors';
import { StudentNavigation } from '../navigation/types';

interface SavedScreenProps {
  navigation: StudentNavigation;
}

export const SavedScreen: React.FC<SavedScreenProps> = ({ navigation }) => {
  const [savedPosts, setSavedPosts] = useState<DiscoveryPostDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchSaved = async () => {
    try {
      const res = await MobileApi.getSavedPosts();
      if (res.success && res.data) {
        setSavedPosts(res.data.map((item: any) => item.post));
      }
    } catch (e) {
      console.error('Error fetching saved:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchSaved();
  }, []);

  const handleUnsave = async (postId: string) => {
    try {
      await MobileApi.unsavePost(postId);
      setSavedPosts((prev) => prev.filter((p) => p.id !== postId));
    } catch {
      // Ignore
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Bookmarked Opportunities</Text>
        <Text style={styles.headerSubtitle}>
          Keep track of important deadlines and verified discoveries.
        </Text>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.teal} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchSaved(); }} />
          }
        >
          {savedPosts.map((item) => (
            <DiscoveryCard
              key={item.id}
              post={item}
              isSaved={true}
              onPress={() => navigation.navigate('DiscoveryDetail', { id: item.id })}
              onSave={() => handleUnsave(item.id)}
            />
          ))}

          {savedPosts.length === 0 && (
            <View style={styles.emptyState}>
              <Text style={styles.emptyIcon}>★</Text>
              <Text style={styles.emptyTitle}>No Bookmarks Saved</Text>
              <Text style={styles.emptyText}>
                Discover and star opportunities from the Home or Explore feed to review them here anytime.
              </Text>
              <TouchableOpacity
                style={styles.exploreBtn}
                onPress={() => navigation.navigate('Explore')}
              >
                <Text style={styles.exploreBtnText}>Explore Discoveries</Text>
              </TouchableOpacity>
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center'
  },
  emptyState: {
    padding: 40,
    alignItems: 'center'
  },
  emptyIcon: {
    fontSize: 32,
    color: '#CBD5E1',
    marginBottom: 12
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 8
  },
  emptyText: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20
  },
  exploreBtn: {
    backgroundColor: colors.teal,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8
  },
  exploreBtnText: {
    color: colors.navyDark,
    fontWeight: '700',
    fontSize: 13
  }
});

