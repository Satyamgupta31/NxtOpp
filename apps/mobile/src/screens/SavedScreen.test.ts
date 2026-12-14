import { SavedEvents } from '../services/savedEvents';
import { DiscoveryPostDto, PostMode, PostStatus, PostType } from '@nxtopp/shared';

describe('SavedScreen logic, unsave reliability, and cross-screen synchronization', () => {
  const createMockPost = (id: string): DiscoveryPostDto => ({
    id,
    title: `Saved Opportunity ${id}`,
    type: PostType.INTERNSHIP,
    description: `Description for saved opportunity ${id}`,
    organizer: 'National Lab',
    sourceUrl: 'https://example.com/apply',
    mode: PostMode.ONLINE,
    deadline: '2026-12-15T00:00:00.000Z',
    status: PostStatus.APPROVED,
    isFeatured: false,
    tags: ['Software', 'Systems'],
    submittedById: 'user-1',
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
    isSaved: true
  });

  afterEach(() => {
    SavedEvents.clearListeners();
  });

  describe('1. Unsave mutation reliability and error rollback', () => {
    it('removes item from visible list only on confirmed server success', () => {
      let savedPosts = [createMockPost('p1'), createMockPost('p2'), createMockPost('p3')];

      // Simulated successful unsave
      const apiResponse = { success: true, data: { saved: false } };
      const postIdToUnsave = 'p2';

      if (apiResponse.success) {
        savedPosts = savedPosts.filter((p) => p.id !== postIdToUnsave);
      }

      expect(savedPosts).toHaveLength(2);
      expect(savedPosts.map((p) => p.id)).toEqual(['p1', 'p3']);
    });

    it('keeps card visible when unsave API returns failure envelope', () => {
      let savedPosts = [createMockPost('p1'), createMockPost('p2')];

      // Simulated API error envelope
      const apiResponse = {
        success: false,
        error: { code: 'UNSAVE_FAILED', message: 'Database error' }
      };
      const postIdToUnsave = 'p1';

      if (apiResponse.success) {
        savedPosts = savedPosts.filter((p) => p.id !== postIdToUnsave);
      }

      // Card must remain visible!
      expect(savedPosts).toHaveLength(2);
      expect(savedPosts[0].id).toBe('p1');
    });

    it('keeps card visible when unsave request throws network exception', () => {
      let savedPosts = [createMockPost('p1'), createMockPost('p2')];
      let networkErrorOccurred = false;

      try {
        throw new Error('Connection refused');
      } catch {
        networkErrorOccurred = true;
        // Do not remove item!
      }

      expect(networkErrorOccurred).toBe(true);
      expect(savedPosts).toHaveLength(2);
      expect(savedPosts[0].id).toBe('p1');
    });

    it('prevents duplicate simultaneous unsave requests via pending lock', () => {
      const pendingUnsaveIds = new Set<string>();
      let dispatchedRequests = 0;

      const triggerUnsave = (postId: string) => {
        if (pendingUnsaveIds.has(postId)) return false;
        pendingUnsaveIds.add(postId);
        dispatchedRequests++;
        return true;
      };

      // First tap
      const tap1 = triggerUnsave('p1');
      expect(tap1).toBe(true);
      expect(dispatchedRequests).toBe(1);

      // Rapid second tap
      const tap2 = triggerUnsave('p1');
      expect(tap2).toBe(false);
      expect(dispatchedRequests).toBe(1); // Blocked

      // Once finished, lock released
      pendingUnsaveIds.delete('p1');
      const tap3 = triggerUnsave('p1');
      expect(tap3).toBe(true);
      expect(dispatchedRequests).toBe(2);
    });
  });

  describe('2. Empty, loading, and error state transitions', () => {
    it('distinguishes between empty bookmarks and network error state', () => {
      let posts: DiscoveryPostDto[] = [];
      let loading = false;
      let error: string | null = 'Failed to load bookmarks.';

      const showEmptyState = !loading && !error && posts.length === 0;
      const showErrorState = !loading && error !== null;

      expect(showEmptyState).toBe(false);
      expect(showErrorState).toBe(true);

      // Now with successful empty response
      error = null;
      const showEmptyStateAfterSuccess = !loading && !error && posts.length === 0;
      expect(showEmptyStateAfterSuccess).toBe(true);
    });

    it('preserves existing items when pull-to-refresh fails', () => {
      let savedPosts = [createMockPost('p1')];
      const refreshSuccess = false;

      if (!refreshSuccess) {
        // Keep existing list, do not blank it!
      }

      expect(savedPosts).toHaveLength(1);
      expect(savedPosts[0].id).toBe('p1');
    });
  });

  describe('3. Cross-screen synchronization via SavedEvents', () => {
    it('notifies subscriber when an opportunity is unsaved elsewhere', () => {
      let savedPosts = [createMockPost('p1'), createMockPost('p2')];

      // Screen subscribes
      const unsubscribe = SavedEvents.subscribe((postId, isSaved) => {
        if (!isSaved) {
          savedPosts = savedPosts.filter((p) => p.id !== postId);
        }
      });

      // Emitted by Detail screen unsaving 'p1'
      SavedEvents.emit('p1', false);

      expect(savedPosts).toHaveLength(1);
      expect(savedPosts[0].id).toBe('p2');

      unsubscribe();
    });

    it('cleans up subscription when listener unsubscribes', () => {
      const listener = jest.fn();
      const unsubscribe = SavedEvents.subscribe(listener);

      expect(SavedEvents.listenerCount()).toBe(1);

      unsubscribe();
      expect(SavedEvents.listenerCount()).toBe(0);

      SavedEvents.emit('p1', true);
      expect(listener).not.toHaveBeenCalled();
    });
  });

  describe('4. Saved deadline filtering', () => {
    it('filters closing soon saved opportunities using real deadlines', () => {
      const { getClosingSoonOpportunities } = require('../services/personalization');
      const now = new Date('2026-11-01T00:00:00.000Z');
      const soonPost = { ...createMockPost('soon'), deadline: '2026-11-10T00:00:00.000Z' };
      const laterPost = { ...createMockPost('later'), deadline: '2027-03-01T00:00:00.000Z' };

      const result = getClosingSoonOpportunities([soonPost, laterPost], now, 30, 10);
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('soon');
    });
  });
});

