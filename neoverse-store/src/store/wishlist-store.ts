import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { api } from '@/lib/api';

interface WishlistState {
  items: string[];
  toggleItem: (productId: string) => Promise<void>;
  isInWishlist: (productId: string) => boolean;
  clearWishlist: () => Promise<void>;
  initItems: (ids: string[]) => void;
  addItem: (productId: string) => Promise<void>;
  removeItem: (productId: string) => Promise<void>;
  syncWithServer: () => Promise<void>;
}

export const useWishlistStore = create<WishlistState>()(
  persist(
    (set, get) => ({
      items: [],
      toggleItem: async (productId) => {
        const isPresent = get().items.includes(productId);

        // Optimistic update
        set((state) => ({
          items: isPresent
            ? state.items.filter((id) => id !== productId)
            : [...state.items, productId],
        }));

        // Sync with server
        try {
          if (isPresent) {
            await api.delete(`/wishlist/${productId}`);
          } else {
            await api.post('/wishlist', { productId });
          }
        } catch (error) {
          // Rollback on error
          console.error('Failed to sync wishlist with server:', error);
          set((state) => ({
            items: isPresent
              ? [...state.items, productId]
              : state.items.filter((id) => id !== productId),
          }));
        }
      },
      isInWishlist: (productId) => get().items.includes(productId),
      clearWishlist: async () => {
        set({ items: [] });

        try {
          await api.delete('/wishlist');
        } catch (error) {
          console.error('Failed to clear wishlist on server:', error);
        }
      },
      initItems: (ids) => set({ items: ids }),
      addItem: async (productId) => {
        if (get().items.includes(productId)) return;

        // Optimistic update
        set((state) => ({ items: [...state.items, productId] }));

        try {
          await api.post('/wishlist', { productId });
        } catch (error) {
          // Rollback on error
          console.error('Failed to add to wishlist on server:', error);
          set((state) => ({ items: state.items.filter((id) => id !== productId) }));
        }
      },
      removeItem: async (productId) => {
        // Optimistic update
        set((state) => ({ items: state.items.filter((id) => id !== productId) }));

        try {
          await api.delete(`/wishlist/${productId}`);
        } catch (error) {
          // Rollback on error
          console.error('Failed to remove from wishlist on server:', error);
          set((state) => ({ items: [...state.items, productId] }));
        }
      },
      syncWithServer: async () => {
        try {
          const response = await api.get('/wishlist');
          if (response && typeof response === 'object' && 'data' in response && response.data && typeof response.data === 'object' && 'wishlist' in response.data && Array.isArray(response.data.wishlist)) {
            set({ items: response.data.wishlist });
          }
        } catch (error) {
          console.error('Failed to sync wishlist from server:', error);
        }
      },
    }),
    { name: 'neoverse-wishlist' }
  )
);
