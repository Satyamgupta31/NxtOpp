import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  RefreshControl
} from 'react-native';
import { CategoryDto, DiscoveryPostDto } from '@nxtopp/shared';
import { MobileApi } from '../services/api';
import { DiscoveryCard } from '../components/DiscoveryCard';
import { colors } from '../theme/colors';
import { StudentNavigation } from '../navigation/types';
import { LoadingState } from '../components/ui';

interface HomeScreenProps {
  navigation: StudentNavigation;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({ navigation }) => {
  const [featured, setFeatured] = useState<DiscoveryPostDto[]>([]);
  const [recent, setRecent] = useState<DiscoveryPostDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const loadData = async () => {
    try {
      const [postsRes, categoriesRes] = await Promise.all([
        MobileApi.getPosts({ limit: 10 }),
        MobileApi.getCategories()
      ]);
      if (postsRes.success && postsRes.data) {
        const posts = postsRes.data;
        setFeatured(posts.filter((p: DiscoveryPostDto) => p.isFeatured));
        setRecent(posts);
      }
      if (categoriesRes.success && categoriesRes.data) {
        setCategories(categoriesRes.data);
      }
    } catch (e) {
      console.error('Error loading home posts:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleSearchSubmit = () => {
    if (searchQuery.trim()) {
      navigation.navigate('Explore', { initialSearch: searchQuery.trim() });
    }
  };

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
    >
      {/* Hero Header */}
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <Text style={styles.brand}>Nxt<Text style={styles.brandHighlight}>Opp</Text></Text>
          <View style={styles.liveTag}>
            <Text style={styles.liveTagText}>VERIFIED DISCOVERY</Text>
          </View>
        </View>
        <Text style={styles.tagline}>
          Academic & Career Opportunities verified by trusted Campus Ambassadors.
        </Text>

        {/* Search Bar */}
        <View style={styles.searchBox}>
          <TextInput
            style={styles.searchInput}
            placeholder="Search hackathons, fellowships, grants..."
            placeholderTextColor="#94A3B8"
            value={searchQuery}
            onChangeText={setSearchQuery}
            onSubmitEditing={handleSearchSubmit}
            returnKeyType="search"
          />
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Search opportunities"
            style={styles.searchBtn}
            onPress={handleSearchSubmit}
          >
            <Text style={styles.searchBtnText}>Search</Text>
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <LoadingState label="Fetching verified opportunities" />
      ) : (
        <View style={styles.content}>
          {/* Quick Category Chips */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsContainer}>
            {[{ id: '', name: 'All' }, ...categories].map(
              (category, idx) => (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={`Filter by ${category.name}`}
                  accessibilityState={{ selected: idx === 0 }}
                  key={category.id || 'all'}
                  style={[styles.chip, idx === 0 && styles.chipActive]}
                  onPress={() => navigation.navigate('Explore', { categoryId: category.id })}
                >
                  <Text style={[styles.chipText, idx === 0 && styles.chipTextActive]}>{category.name}</Text>
                </TouchableOpacity>
              )
            )}
          </ScrollView>

          {/* Featured Discoveries */}
          {featured.length > 0 && (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Featured Opportunities</Text>
                <TouchableOpacity onPress={() => navigation.navigate('Explore')}>
                  <Text style={styles.seeAll}>See all →</Text>
                </TouchableOpacity>
              </View>
              {featured.map((post) => (
                <DiscoveryCard
                  key={post.id}
                  post={post}
                  onPress={() => navigation.navigate('DiscoveryDetail', { id: post.id })}
                />
              ))}
            </View>
          )}

          {/* Recently Verified */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Recently Verified</Text>
              <TouchableOpacity onPress={() => navigation.navigate('Explore')}>
                <Text style={styles.seeAll}>View all →</Text>
              </TouchableOpacity>
            </View>
            {recent.map((post) => (
              <DiscoveryCard
                key={post.id}
                post={post}
                onPress={() => navigation.navigate('DiscoveryDetail', { id: post.id })}
              />
            ))}
          </View>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background
  },
  header: {
    backgroundColor: colors.navy,
    paddingHorizontal: 20,
    paddingTop: 48,
    paddingBottom: 24
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8
  },
  brand: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.white
  },
  brandHighlight: {
    color: colors.teal
  },
  liveTag: {
    backgroundColor: 'rgba(0, 209, 178, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(0, 209, 178, 0.3)'
  },
  liveTagText: {
    color: colors.teal,
    fontSize: 10,
    fontWeight: '700'
  },
  tagline: {
    color: '#94A3B8',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 16
  },
  searchBox: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderRadius: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1'
  },
  searchInput: {
    flex: 1,
    height: 44,
    fontSize: 14,
    color: colors.textPrimary
  },
  searchBtn: {
    backgroundColor: colors.teal,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6
  },
  searchBtnText: {
    color: colors.navyDark,
    fontWeight: '700',
    fontSize: 12
  },
  loadingContainer: {
    padding: 40,
    alignItems: 'center'
  },
  loadingText: {
    marginTop: 12,
    color: colors.slate,
    fontSize: 13
  },
  content: {
    padding: 16
  },
  chipsContainer: {
    marginBottom: 16
  },
  chip: {
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    borderWidth: 1,
    borderColor: colors.border
  },
  chipActive: {
    backgroundColor: colors.navy,
    borderColor: colors.navy
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.slateDark
  },
  chipTextActive: {
    color: colors.white
  },
  section: {
    marginBottom: 20
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary
  },
  seeAll: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.teal
  }
});
