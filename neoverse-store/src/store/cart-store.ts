import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CartItem, Product } from '@/types';
import { api } from '@/lib/api';

interface CartState {
  items: CartItem[];
  addItem: (product: Product, quantity?: number) => Promise<void>;
  removeItem: (productId: string) => Promise<void>;
  updateQuantity: (productId: string, quantity: number) => Promise<void>;
  clearCart: () => Promise<void>;
  getTotalItems: () => number;
  getSubtotal: () => number;
  setItems: (items: CartItem[]) => void;
  syncWithServer: () => Promise<void>;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      addItem: async (product, quantity = 1) => {
        const safeQuantity = Math.max(1, Math.floor(quantity));
        set((state) => {
          const existing = state.items.find((item) => item.product._id === product._id);
          if (existing) {
            return {
              items: state.items.map((item) =>
                item.product._id === product._id
                  ? { ...item, quantity: Math.min(item.product.stock, item.quantity + safeQuantity) }
                  : item
              ),
            };
          }
          return { items: [...state.items, { product, quantity: Math.min(product.stock, safeQuantity) }] };
        });

        // Sync with server if authenticated
        try {
          await api.post('/cart/add', {
            productId: product._id,
            quantity: safeQuantity,
          });
        } catch (error) {
          console.error('Failed to sync cart with server:', error);
        }
      },
      removeItem: async (productId) => {
        set((state) => ({
          items: state.items.filter((item) => item.product._id !== productId),
        }));

        // Sync with server if authenticated
        try {
          await api.delete(`/cart/${productId}`);
        } catch (error) {
          console.error('Failed to sync cart removal with server:', error);
        }
      },
      updateQuantity: async (productId, quantity) => {
        set((state) => ({
          items: state.items
            .map((item) =>
              item.product._id === productId
                ? { ...item, quantity: Math.min(item.product.stock, Math.max(1, Math.floor(quantity))) }
                : item
            )
            .filter((item) => item.product.stock > 0),
        }));

        // Sync with server if authenticated
        try {
          await api.put(`/cart/${productId}`, { quantity });
        } catch (error) {
          console.error('Failed to sync cart update with server:', error);
        }
      },
      clearCart: async () => {
        set({ items: [] });

        // Sync with server if authenticated
        try {
          await api.delete('/cart');
        } catch (error) {
          console.error('Failed to clear cart on server:', error);
        }
      },
      getTotalItems: () => get().items.reduce((total, item) => total + item.quantity, 0),
      getSubtotal: () =>
        get().items.reduce(
          (total, item) =>
            total + (item.product.price - (item.product.price * item.product.discount) / 100) * item.quantity,
          0
        ),
      setItems: (items) => set({ items }),
      syncWithServer: async () => {
        try {
          const response = await api.get('/cart');
          if (response && typeof response === 'object' && 'data' in response && response.data && typeof response.data === 'object' && 'items' in response.data && Array.isArray(response.data.items)) {
            set({ items: response.data.items });
          }
        } catch (error) {
          console.error('Failed to sync cart from server:', error);
        }
      },
    }),
    { name: 'neoverse-cart' }
  )
);
