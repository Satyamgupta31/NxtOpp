import React, { useState } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, SafeAreaView, StatusBar } from 'react-native';
import { HomeScreen } from './src/screens/HomeScreen';
import { ExploreScreen } from './src/screens/ExploreScreen';
import { ContributeScreen } from './src/screens/ContributeScreen';
import { ContributionsScreen } from './src/screens/ContributionsScreen';
import { DiscoveryDetailScreen } from './src/screens/DiscoveryDetailScreen';
import { SavedScreen } from './src/screens/SavedScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { colors } from './src/theme/colors';

export default function App() {
  const [currentTab, setCurrentTab] = useState<'Home' | 'Explore' | 'Contribute' | 'Contributions' | 'Saved' | 'Profile'>('Home');
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [exploreParams, setExploreParams] = useState<any>(null);

  const navigation = {
    navigate: (screen: string, params?: any) => {
      if (screen === 'DiscoveryDetail' && params?.id) {
        setSelectedPostId(params.id);
      } else if (screen === 'Explore') {
        setSelectedPostId(null);
        setExploreParams(params || null);
        setCurrentTab('Explore');
      } else if (screen === 'Contributions') {
        setSelectedPostId(null);
        setCurrentTab('Contributions');
      } else if (['Home', 'Contribute', 'Saved', 'Profile'].includes(screen)) {
        setSelectedPostId(null);
        setCurrentTab(screen as any);
      }
    },
    goBack: () => {
      setSelectedPostId(null);
    }
  };

  const renderCurrentScreen = () => {
    if (selectedPostId) {
      return (
        <DiscoveryDetailScreen
          route={{ params: { id: selectedPostId } }}
          navigation={navigation}
        />
      );
    }

    switch (currentTab) {
      case 'Home':
        return <HomeScreen navigation={navigation} />;
      case 'Explore':
        return <ExploreScreen navigation={navigation} route={{ params: exploreParams }} />;
      case 'Contribute':
        return <ContributeScreen navigation={navigation} />;
      case 'Contributions':
        return <ContributionsScreen navigation={navigation} />;
      case 'Saved':
        return <SavedScreen navigation={navigation} />;
      case 'Profile':
        return <ProfileScreen />;
      default:
        return <HomeScreen navigation={navigation} />;
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={colors.navy} />
      
      {/* Main Content Area */}
      <View style={styles.content}>{renderCurrentScreen()}</View>

      {/* Bottom Navigation Tab Bar */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => {
            setSelectedPostId(null);
            setCurrentTab('Home');
          }}
        >
          <Text style={[styles.tabIcon, currentTab === 'Home' && !selectedPostId && styles.tabIconActive]}>
            🏠
          </Text>
          <Text style={[styles.tabLabel, currentTab === 'Home' && !selectedPostId && styles.tabLabelActive]}>
            Home
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => {
            setSelectedPostId(null);
            setExploreParams(null);
            setCurrentTab('Explore');
          }}
        >
          <Text style={[styles.tabIcon, currentTab === 'Explore' && !selectedPostId && styles.tabIconActive]}>
            🔍
          </Text>
          <Text style={[styles.tabLabel, currentTab === 'Explore' && !selectedPostId && styles.tabLabelActive]}>
            Explore
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => {
            setSelectedPostId(null);
            setCurrentTab('Contribute');
          }}
        >
          <View style={styles.contributeIconCircle}>
            <Text style={styles.contributeIcon}>+</Text>
          </View>
          <Text style={[styles.tabLabel, currentTab === 'Contribute' && !selectedPostId && styles.tabLabelActive]}>
            Submit
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => {
            setSelectedPostId(null);
            setCurrentTab('Saved');
          }}
        >
          <Text style={[styles.tabIcon, currentTab === 'Saved' && !selectedPostId && styles.tabIconActive]}>
            ★
          </Text>
          <Text style={[styles.tabLabel, currentTab === 'Saved' && !selectedPostId && styles.tabLabelActive]}>
            Saved
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => {
            setSelectedPostId(null);
            setCurrentTab('Profile');
          }}
        >
          <Text style={[styles.tabIcon, currentTab === 'Profile' && !selectedPostId && styles.tabIconActive]}>
            👤
          </Text>
          <Text style={[styles.tabLabel, currentTab === 'Profile' && !selectedPostId && styles.tabLabelActive]}>
            Profile
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.navy
  },
  content: {
    flex: 1,
    backgroundColor: '#F8FAFC'
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingVertical: 8,
    paddingBottom: 12,
    justifyContent: 'space-around',
    alignItems: 'center'
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1
  },
  tabIcon: {
    fontSize: 20,
    color: '#94A3B8',
    marginBottom: 2
  },
  tabIconActive: {
    color: colors.teal
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.slate
  },
  tabLabelActive: {
    color: colors.navy,
    fontWeight: '700'
  },
  contributeIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.teal,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 2
  },
  contributeIcon: {
    color: colors.navyDark,
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 22
  }
});

