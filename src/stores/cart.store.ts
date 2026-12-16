import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { STORAGE_KEYS } from '@common/constants';
import type { BookingCartItem, CartItem, DeliveryMethod, Product, ProductCartItem } from '@common/types';
import { slugify } from '@common/utils/slugify';

interface CartState {
  items: CartItem[];
  deliveryMethod: DeliveryMethod;
  pickupBranchId: string;
  voucherCode: string | null;
  voucherDiscount: number;
  addProduct: (item: Omit<ProductCartItem, 'kind' | 'id'>, maxStock?: number) => void;
  addBooking: (item: Omit<BookingCartItem, 'kind' | 'id'>) => void;
  updateProductQuantity: (itemId: string, quantity: number) => void;
  syncCartWithCatalog: (liveProducts: Product[]) => void;
  removeItem: (itemId: string) => void;
  setDeliveryMethod: (method: DeliveryMethod) => void;
  setPickupBranchId: (branchId: string) => void;
  applyVoucher: (code: string, discountAmount: number) => void;
  clearVoucher: () => void;
  clearCart: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      deliveryMethod: 'PICKUP_AT_BRANCH',
      pickupBranchId: 'br_q1',
      voucherCode: null,
      voucherDiscount: 0,

      addProduct: (input, maxStock) =>
        set((state) => {
          const totalInCartForProduct = state.items
            .filter((i): i is ProductCartItem => i.kind === 'PRODUCT' && i.productId === input.productId)
            .reduce((sum, i) => sum + i.quantity, 0);

          const allowedAdd =
            typeof maxStock === 'number'
              ? Math.max(0, Math.min(input.quantity, maxStock - totalInCartForProduct))
              : input.quantity;
          if (allowedAdd <= 0) return state;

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
                  ? { ...i, unitPrice: input.unitPrice, quantity: i.quantity + allowedAdd }
                  : i
              ),
            };
          }

          const newItem: ProductCartItem = {
            ...input,
            quantity: allowedAdd,
            kind: 'PRODUCT',
            id: `prod_${input.productId}_${input.comboId ?? 'std'}`,
          };
          const hasBooking = state.items.some((i) => i.kind === 'BOOKING');
          return {
            items: [...state.items, newItem],
            deliveryMethod:
              state.items.length === 0 && !hasBooking ? 'HOME_DELIVERY' : state.deliveryMethod,
          };
        }),

      addBooking: (input) =>
        set((state) => {
          const petKey = slugify(input.petInfo.petName) || 'pet';
          const newItem: BookingCartItem = {
            ...input,
            kind: 'BOOKING',
            id: `book_${input.serviceId}_${input.branchId}_${input.bookingDate}_${input.startTime}_${petKey}`,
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

      syncCartWithCatalog: (liveProducts) =>
        set((state) => {
          const productMap = new Map(liveProducts.map((p) => [p.id, p]));
          const allocatedByProduct = new Map<string, number>();
          const nextItems: CartItem[] = [];

          for (const item of state.items) {
            if (item.kind !== 'PRODUCT') {
              nextItems.push(item);
              continue;
            }
            const live = productMap.get(item.productId);
            if (!live || live.stock <= 0) continue;

            const used = allocatedByProduct.get(item.productId) ?? 0;
            const remaining = Math.max(0, live.stock - used);
            if (remaining <= 0) continue;

            const clampedQty = Math.min(item.quantity, remaining);
            allocatedByProduct.set(item.productId, used + clampedQty);
            nextItems.push({
              ...item,
              name: live.name,
              imageUrl: live.imageUrl,
              unitPrice: live.price,
              quantity: clampedQty,
            });
          }

          return { items: nextItems };
        }),

      removeItem: (itemId) =>
        set((state) => ({
          items: state.items.filter((i) => i.id !== itemId),
        })),

      setDeliveryMethod: (deliveryMethod) => set({ deliveryMethod }),
      setPickupBranchId: (pickupBranchId) => set({ pickupBranchId }),
      applyVoucher: (voucherCode, voucherDiscount) => set({ voucherCode, voucherDiscount }),
      clearVoucher: () => set({ voucherCode: null, voucherDiscount: 0 }),
      clearCart: () =>
        set({
          items: [],
          pickupBranchId: 'br_q1',
          voucherCode: null,
          voucherDiscount: 0,
        }),
    }),
    { name: STORAGE_KEYS.CART }
  )
);
