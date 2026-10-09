import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator
} from 'react-native';
import { DiscoveryPostDto } from '@nxtopp/shared';
import { MobileApi } from '../services/api';
import { DiscoveryCard } from '../components/DiscoveryCard';
import { colors } from '../theme/colors';
import { ExploreParams, StudentNavigation } from '../navigation/types';

interface ExploreScreenProps {
  navigation: StudentNavigation;
  route?: { params?: ExploreParams };
}

export const ExploreScreen: React.FC<ExploreScreenProps> = ({ navigation, route }) => {
  const initialSearch = route?.params?.initialSearch || '';
  const categoryId = route?.params?.categoryId || '';
  const [search, setSearch] = useState(initialSearch);
  const [selectedType, setSelectedType] = useState<string>('');
  const [posts, setPosts] = useState<DiscoveryPostDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);

  const fetchDiscoveries = async () => {
    setLoading(true);
    try {
      const res = await MobileApi.getPosts({
        search: search.trim() || undefined,
        type: selectedType || undefined,
        categoryId: categoryId || undefined,
        limit: 20
      });
      if (res.success && res.data) {
        setPosts(res.data);
        setTotal(res.meta?.total || res.data.length);
      }
    } catch (e) {
      console.error('Error in explore search:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDiscoveries();
  }, [selectedType, categoryId]);

  const types = [
    { label: 'All Types', value: '' },
    { label: 'Fellowships', value: 'FELLOWSHIP' },
    { label: 'Hackathons', value: 'HACKATHON' },
    { label: 'Research', value: 'RESEARCH_GRANT' },
    { label: 'Internships', value: 'INTERNSHIP' },
    { label: 'Workshops', value: 'WORKSHOP' },
    { label: 'Conferences', value: 'CONFERENCE' },
    { label: 'Scholarships', value: 'SCHOLARSHIP' }
  ];

  return (
    <View style={styles.container}>
      {/* Search Header */}
      <View style={styles.header}>
        <View style={styles.searchRow}>
          <TextInput
            style={styles.searchInput}
            placeholder="Search by title, organizer, keywords..."
            placeholderTextColor="#94A3B8"
            value={search}
            onChangeText={setSearch}
            onSubmitEditing={fetchDiscoveries}
            returnKeyType="search"
          />
          <TouchableOpacity style={styles.searchBtn} onPress={fetchDiscoveries}>
            <Text style={styles.searchBtnText}>Filter</Text>
          </TouchableOpacity>
        </View>

        {/* Type Filter Pills */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterList}>
          {types.map((item) => (
            <TouchableOpacity
              key={item.value || 'all'}
              style={[styles.filterPill, selectedType === item.value && styles.filterPillActive]}
              onPress={() => setSelectedType(item.value)}
            >
              <Text
                style={[
                  styles.filterPillText,
                  selectedType === item.value && styles.filterPillTextActive
                ]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Results Meta */}
      <View style={styles.metaRow}>
        <Text style={styles.metaCount}>
          {loading ? 'Searching...' : `Showing ${posts.length} of ${total} verified opportunities`}
        </Text>
      </View>

      {/* List */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.teal} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.listContent}>
          {posts.map((post) => (
            <DiscoveryCard
              key={post.id}
              post={post}
              onPress={() => navigation.navigate('DiscoveryDetail', { id: post.id })}
            />
          ))}

          {posts.length === 0 && (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>No matching discoveries</Text>
              <Text style={styles.emptyText}>
                Try adjusting your search terms or filters to find active opportunities.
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
    paddingHorizontal: 16,
    paddingBottom: 16
  },
  searchRow: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderRadius: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
    marginBottom: 12
  },
  searchInput: {
    flex: 1,
    height: 42,
    fontSize: 14,
    color: colors.textPrimary
  },
  searchBtn: {
    backgroundColor: colors.teal,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6
  },
  searchBtnText: {
    color: colors.navyDark,
    fontWeight: '700',
    fontSize: 12
  },
  filterList: {
    marginTop: 4
  },
  filterPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)'
  },
  filterPillActive: {
    backgroundColor: colors.teal,
    borderColor: colors.teal
  },
  filterPillText: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '600'
  },
  filterPillTextActive: {
    color: colors.navyDark,
    fontWeight: '700'
  },
  metaRow: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#F1F5F9'
  },
  metaCount: {
    fontSize: 12,
    color: colors.slate,
    fontWeight: '500'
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

