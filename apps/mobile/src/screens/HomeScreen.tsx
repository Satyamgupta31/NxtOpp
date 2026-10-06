import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl
} from 'react-native';
import { DiscoveryPostDto } from '@nxtopp/shared';
import { MobileApi } from '../services/api';
import { DiscoveryCard } from '../components/DiscoveryCard';
import { colors } from '../theme/colors';

interface HomeScreenProps {
  navigation: any;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({ navigation }) => {
  const [featured, setFeatured] = useState<DiscoveryPostDto[]>([]);
  const [recent, setRecent] = useState<DiscoveryPostDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const loadData = async () => {
    try {
      const res = await MobileApi.getPosts({ limit: 10 });
      if (res.success && res.data) {
        const posts = res.data;
        setFeatured(posts.filter((p: DiscoveryPostDto) => p.isFeatured));
        setRecent(posts);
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
          <TouchableOpacity style={styles.searchBtn} onPress={handleSearchSubmit}>
            <Text style={styles.searchBtnText}>Search</Text>
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.teal} />
          <Text style={styles.loadingText}>Fetching verified opportunities...</Text>
        </View>
      ) : (
        <View style={styles.content}>
          {/* Quick Category Chips */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsContainer}>
            {['All', 'Fellowships', 'Hackathons', 'Research', 'Internships', 'Conferences'].map(
              (cat, idx) => (
                <TouchableOpacity
                  key={idx}
                  style={[styles.chip, idx === 0 && styles.chipActive]}
                  onPress={() => navigation.navigate('Explore', { category: cat === 'All' ? '' : cat })}
                >
                  <Text style={[styles.chipText, idx === 0 && styles.chipTextActive]}>{cat}</Text>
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
    backgroundColor: '#F8FAFC'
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
