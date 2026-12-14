type SavedChangeListener = (postId: string, isSaved: boolean) => void;

const listeners = new Set<SavedChangeListener>();

export const SavedEvents = {
  subscribe(listener: SavedChangeListener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  emit(postId: string, isSaved: boolean): void {
    listeners.forEach((listener) => {
      try {
        listener(postId, isSaved);
      } catch (err) {
        console.error('Error in SavedEvents listener:', err);
      }
    });
  },

  listenerCount(): number {
    return listeners.size;
  },

  clearListeners(): void {
    listeners.clear();
  }
};

