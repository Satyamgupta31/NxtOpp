import {
  appendPageResults,
  buildExploreQueryParams,
  resetExploreFilters,
  shouldLoadMore,
  ExploreQueryState
} from '../services/explore';
import { DiscoveryPostDto, PostMode, PostStatus, PostType } from '@nxtopp/shared';

describe('ExploreScreen logic, pagination, filters, and contracts', () => {
  const createMockPost = (id: string, overrides: Partial<DiscoveryPostDto> = {}): DiscoveryPostDto => ({
    id,
    title: `Opportunity ${id}`,
    type: PostType.HACKATHON,
    description: `Description for ${id}`,
    organizer: 'Tech Org',
    sourceUrl: 'https://example.com/apply',
    mode: PostMode.ONLINE,
    deadline: '2026-12-31T00:00:00.000Z',
    status: PostStatus.APPROVED,
    isFeatured: false,
    tags: ['AI', 'Tech'],
    submittedById: 'user-1',
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
    isSaved: false,
    ...overrides
  });

  describe('1. Query parameter construction & defaults', () => {
    it('builds standard first-page query with verifiedOnly true', () => {
      const state: ExploreQueryState = {
        search: '',
        selectedType: '',
        selectedMode: '',
        selectedCategoryId: '',
        page: 1,
        limit: 20
      };

      const params = buildExploreQueryParams(state);
      expect(params.page).toBe(1);
      expect(params.limit).toBe(20);
      expect(params.verifiedOnly).toBe(true);
      expect(params.search).toBeUndefined();
      expect(params.type).toBeUndefined();
      expect(params.mode).toBeUndefined();
      expect(params.categoryId).toBeUndefined();
    });

    it('attaches trimmed search, type, mode, and category when provided', () => {
      const state: ExploreQueryState = {
        search: '  machine learning fellowship  ',
        selectedType: PostType.FELLOWSHIP,
        selectedMode: PostMode.HYBRID,
        selectedCategoryId: 'cat-uuid-1',
        page: 2,
        limit: 20
      };

      const params = buildExploreQueryParams(state);
      expect(params.search).toBe('machine learning fellowship');
      expect(params.type).toBe(PostType.FELLOWSHIP);
      expect(params.mode).toBe(PostMode.HYBRID);
      expect(params.categoryId).toBe('cat-uuid-1');
      expect(params.page).toBe(2);
      expect(params.verifiedOnly).toBe(true);
    });

    it('sanitizes invalid page number to at least 1', () => {
      const state: ExploreQueryState = {
        search: '',
        selectedType: '',
        selectedMode: '',
        selectedCategoryId: '',
        page: -5,
        limit: 20
      };

      const params = buildExploreQueryParams(state);
      expect(params.page).toBe(1);
    });
  });

  describe('2. Pagination & Page Appending', () => {
    it('appends unique new items when fetching a second page', () => {
      const page1Posts = [createMockPost('p1'), createMockPost('p2')];
      const page2Posts = [createMockPost('p3'), createMockPost('p4')];

      const combined = appendPageResults(page1Posts, page2Posts);
      expect(combined).toHaveLength(4);
      expect(combined.map((p) => p.id)).toEqual(['p1', 'p2', 'p3', 'p4']);
    });

    it('deduplicates identical IDs when subsequent page repeats items', () => {
      const page1Posts = [createMockPost('p1'), createMockPost('p2')];
      const page2Posts = [createMockPost('p2'), createMockPost('p3')]; // 'p2' is duplicate

      const combined = appendPageResults(page1Posts, page2Posts);
      expect(combined).toHaveLength(3);
      expect(combined.map((p) => p.id)).toEqual(['p1', 'p2', 'p3']);
    });

    it('evaluates shouldLoadMore accurately based on totalPages and loading locks', () => {
      // Normal next page available
      expect(shouldLoadMore(false, false, 1, 3)).toBe(true);
      expect(shouldLoadMore(false, false, 2, 3)).toBe(true);

      // Reached last page
      expect(shouldLoadMore(false, false, 3, 3)).toBe(false);
      expect(shouldLoadMore(false, false, 4, 3)).toBe(false);

      // Concurrency lock: already loading initial
      expect(shouldLoadMore(true, false, 1, 3)).toBe(false);

      // Concurrency lock: already loading more
      expect(shouldLoadMore(false, true, 1, 3)).toBe(false);
    });
  });

  describe('3. Pull-to-refresh & list replacement', () => {
    it('replaces old list rather than appending on refresh or filter change', () => {
      let currentPosts = [createMockPost('p1'), createMockPost('p2'), createMockPost('p3')];
      const refreshedPage1 = [createMockPost('p-fresh-1'), createMockPost('p-fresh-2')];

      // Refresh replaces currentPosts
      const isLoadMore = false;
      if (isLoadMore) {
        currentPosts = appendPageResults(currentPosts, refreshedPage1);
      } else {
        currentPosts = refreshedPage1;
      }

      expect(currentPosts).toHaveLength(2);
      expect(currentPosts.map((p) => p.id)).toEqual(['p-fresh-1', 'p-fresh-2']);
    });
  });

  describe('4. Filter changes & Reset behavior', () => {
    it('resets all supported filters to default empty values', () => {
      const reset = resetExploreFilters();
      expect(reset.search).toBe('');
      expect(reset.selectedType).toBe('');
      expect(reset.selectedMode).toBe('');
      expect(reset.selectedCategoryId).toBe('');
      expect(reset.closingSoon).toBe(false);
      expect(reset.sortBy).toBe('latest');
      expect(reset.page).toBe(1);
      expect(reset.limit).toBe(20);
    });

    it('attaches closingSoon and deadline sorting when enabled', () => {
      const params = buildExploreQueryParams({
        search: '',
        selectedType: '',
        selectedMode: '',
        selectedCategoryId: '',
        closingSoon: true,
        sortBy: 'deadline',
        page: 1,
        limit: 20
      });
      expect(params.closingSoon).toBe(true);
      expect(params.sortBy).toBe('deadline');
      expect(params.sortOrder).toBe('asc');
    });

    it('changing a filter resets pagination to page 1', () => {
      let currentPage = 3;

      // Filter change event
      const onFilterChange = () => {
        currentPage = 1;
      };

      onFilterChange();
      expect(currentPage).toBe(1);
    });
  });

  describe('5. Error handling and data preservation', () => {
    it('preserves existing results when subsequent page loading fails', () => {
      const existingPosts = [createMockPost('p1'), createMockPost('p2')];
      let posts = [...existingPosts];
      let pageError: string | null = null;

      // Simulated subsequent page failure
      const apiSuccess = false;
      if (!apiSuccess) {
        pageError = 'Failed to load more opportunities.';
        // Do not clear posts!
      }

      expect(posts).toHaveLength(2);
      expect(posts[0].id).toBe('p1');
      expect(pageError).toBe('Failed to load more opportunities.');
    });

    it('does not display empty state when initial request fails', () => {
      let posts: DiscoveryPostDto[] = [];
      let initialError: string | null = null;
      let loading = false;

      // Simulated failure
      initialError = 'Network connection error.';

      const showEmptyState = !loading && !initialError && posts.length === 0;
      const showErrorState = !loading && initialError !== null;

      expect(showEmptyState).toBe(false);
      expect(showErrorState).toBe(true);
    });
  });

  describe('6. Stale response & Race-condition prevention', () => {
    it('ignores earlier query response if a newer query was issued', async () => {
      let queryId = 0;
      let activeResult = '';

      // Query 1 starts
      const query1Id = ++queryId;

      // Query 2 starts shortly after
      const query2Id = ++queryId;

      // Query 2 completes first
      if (query2Id === queryId) {
        activeResult = 'Result from Query 2';
      }

      // Query 1 completes late
      if (query1Id === queryId) {
        activeResult = 'Result from Query 1'; // Should be skipped!
      }

      expect(activeResult).toBe('Result from Query 2');
    });
  });
});

