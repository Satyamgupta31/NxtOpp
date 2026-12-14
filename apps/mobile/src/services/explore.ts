import { DiscoveryPostDto } from '@nxtopp/shared';

export type ExploreSortBy = 'latest' | 'deadline';

export interface ExploreQueryState {
  search: string;
  selectedType: string;
  selectedMode: string;
  selectedCategoryId: string;
  closingSoon?: boolean;
  sortBy?: ExploreSortBy;
  page: number;
  limit: number;
}

/**
 * Builds backend-aligned query parameters for the Explore screen.
 */
export function buildExploreQueryParams(state: ExploreQueryState): {
  page: number;
  limit: number;
  search?: string;
  type?: string;
  mode?: string;
  categoryId?: string;
  closingSoon?: boolean;
  sortBy?: ExploreSortBy;
  sortOrder?: 'asc' | 'desc';
  verifiedOnly: boolean;
} {
  const sortBy = state.sortBy;
  return {
    page: Math.max(1, state.page || 1),
    limit: state.limit || 20,
    search: state.search?.trim() || undefined,
    type: state.selectedType || undefined,
    mode: state.selectedMode || undefined,
    categoryId: state.selectedCategoryId || undefined,
    closingSoon: state.closingSoon ? true : undefined,
    sortBy: sortBy || undefined,
    sortOrder: sortBy === 'deadline' ? 'asc' : sortBy === 'latest' ? 'desc' : undefined,
    verifiedOnly: true
  };
}

/**
 * Appends subsequent page items to the existing list while deduplicating by ID.
 */
export function appendPageResults(
  existingPosts: DiscoveryPostDto[],
  incomingPosts: DiscoveryPostDto[]
): DiscoveryPostDto[] {
  const existingIds = new Set(existingPosts.map((p) => p.id));
  const uniqueIncoming = incomingPosts.filter((p) => !existingIds.has(p.id));
  return [...existingPosts, ...uniqueIncoming];
}

/**
 * Resets all active filters and returns the default query state.
 */
export function resetExploreFilters(): ExploreQueryState {
  return {
    search: '',
    selectedType: '',
    selectedMode: '',
    selectedCategoryId: '',
    closingSoon: false,
    sortBy: 'latest',
    page: 1,
    limit: 20
  };
}

/**
 * Evaluates whether an additional page should be requested.
 */
export function shouldLoadMore(
  loading: boolean,
  loadingMore: boolean,
  currentPage: number,
  totalPages: number
): boolean {
  if (loading || loadingMore) return false;
  return currentPage < totalPages;
}
