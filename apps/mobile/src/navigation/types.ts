export type TabName = 'Home' | 'Explore' | 'Contribute' | 'Saved' | 'Profile';

export interface ExploreParams {
  initialSearch?: string;
  categoryId?: string;
}

export interface StudentNavigation {
  navigate(screen: 'DiscoveryDetail', params: { id: string }): void;
  navigate(screen: 'Explore', params?: ExploreParams): void;
  navigate(screen: 'Contributions'): void;
  navigate(screen: 'Notifications'): void;
  navigate(screen: TabName): void;
  goBack(): void;
}
