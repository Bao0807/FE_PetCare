import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { STORAGE_KEYS } from '@common/constants';
import type { BookingCartItem, CartItem, DeliveryMethod, ProductCartItem } from '@common/types';

interface CartState {
  items: CartItem[];
  deliveryMethod: DeliveryMethod;
  voucherCode: string | null;
  voucherDiscount: number;
  addProduct: (item: Omit<ProductCartItem, 'kind' | 'id'>) => void;
  addBooking: (item: Omit<BookingCartItem, 'kind' | 'id'>) => void;
  updateProductQuantity: (itemId: string, quantity: number) => void;
  removeItem: (itemId: string) => void;
  setDeliveryMethod: (method: DeliveryMethod) => void;
  applyVoucher: (code: string, discountAmount: number) => void;
  clearVoucher: () => void;
  clearCart: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      deliveryMethod: 'PICKUP_AT_BRANCH',
      voucherCode: null,
      voucherDiscount: 0,

      addProduct: (input) =>
        set((state) => {
          const existing = state.items.find(
            (i): i is ProductCartItem =>
              i.kind === 'PRODUCT' &&
              i.productId === input.productId &&
              i.comboId === input.comboId
          );

          if (existing) {
            return {
              items: state.items.map((i) =>
                i.id === existing.id && i.kind === 'PRODUCT'
                  ? { ...i, quantity: i.quantity + input.quantity }
                  : i
              ),
            };
          }

          const newItem: ProductCartItem = {
            ...input,
            kind: 'PRODUCT',
            id: `prod_${input.productId}_${input.comboId ?? 'std'}`,
          };
          return { items: [...state.items, newItem] };
        }),

      addBooking: (input) =>
        set((state) => {
          const newItem: BookingCartItem = {
            ...input,
            kind: 'BOOKING',
            id: `book_${input.serviceId}_${input.branchId}_${input.bookingDate}_${input.startTime}`,
          };
          const filtered = state.items.filter((i) => i.id !== newItem.id);
          return {
            items: [...filtered, newItem],
            deliveryMethod: 'PICKUP_AT_BRANCH',
          };
        }),

      updateProductQuantity: (itemId, quantity) =>
        set((state) => {
          if (quantity <= 0) {
            return { items: state.items.filter((i) => i.id !== itemId) };
          }
          return {
            items: state.items.map((i) =>
              i.id === itemId && i.kind === 'PRODUCT' ? { ...i, quantity } : i
            ),
          };
        }),

      removeItem: (itemId) =>
        set((state) => ({
          items: state.items.filter((i) => i.id !== itemId),
        })),

      setDeliveryMethod: (deliveryMethod) => set({ deliveryMethod }),
      applyVoucher: (voucherCode, voucherDiscount) => set({ voucherCode, voucherDiscount }),
      clearVoucher: () => set({ voucherCode: null, voucherDiscount: 0 }),
      clearCart: () =>
        set({
          items: [],
          voucherCode: null,
          voucherDiscount: 0,
        }),
    }),
    { name: STORAGE_KEYS.CART }
  )
);
