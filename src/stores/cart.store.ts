'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { STORAGE_KEYS } from '@common/constants';
import type { BookingCartItem, CartItem, ComboPackage, DeliveryMethod, PetService, Product, ProductCartItem } from '@common/types';
import { getPurchasableStock } from '@common/utils/discount';
import { slugify } from '@common/utils/slugify';

interface UserCartSnapshot {
  items: CartItem[];
  deliveryMethod: DeliveryMethod;
  pickupBranchId: string;
  voucherCode: string | null;
  voucherDiscount: number;
}

const EMPTY_SNAPSHOT: UserCartSnapshot = {
  items: [],
  deliveryMethod: 'PICKUP_AT_BRANCH',
  pickupBranchId: '',
  voucherCode: null,
  voucherDiscount: 0,
};

function toSnapshot(state: UserCartSnapshot): UserCartSnapshot {
  return {
    items: state.items,
    deliveryMethod: state.deliveryMethod,
    pickupBranchId: state.pickupBranchId,
    voucherCode: state.voucherCode,
    voucherDiscount: state.voucherDiscount,
  };
}

interface CartState extends UserCartSnapshot {
  activeUserId: string | null;
  cartsByUser: Record<string, UserCartSnapshot>;
  addProduct: (item: Omit<ProductCartItem, 'kind' | 'id'>, maxStock?: number) => void;
  addBooking: (item: Omit<BookingCartItem, 'kind' | 'id'>) => void;
  updateProductQuantity: (itemId: string, quantity: number) => void;
  syncCartWithCatalog: (liveProducts: Product[], liveServices?: PetService[], combos?: ComboPackage[]) => void;
  removeItem: (itemId: string) => void;
  setDeliveryMethod: (method: DeliveryMethod) => void;
  setPickupBranchId: (branchId: string) => void;
  applyVoucher: (code: string, discountAmount: number) => void;
  clearVoucher: () => void;
  clearCart: () => void;
  loadUserCart: (userId: string) => void;
  detachUserCart: () => void;
}

function withUserSync(
  state: CartState,
  patch: Partial<UserCartSnapshot>
): Partial<CartState> {
  const nextSnapshot: UserCartSnapshot = {
    items: patch.items ?? state.items,
    deliveryMethod: patch.deliveryMethod ?? state.deliveryMethod,
    pickupBranchId: patch.pickupBranchId ?? state.pickupBranchId,
    voucherCode: patch.voucherCode !== undefined ? patch.voucherCode : state.voucherCode,
    voucherDiscount: patch.voucherDiscount !== undefined ? patch.voucherDiscount : state.voucherDiscount,
  };

  if (!state.activeUserId) {
    return nextSnapshot;
  }

  return {
    ...nextSnapshot,
    cartsByUser: {
      ...state.cartsByUser,
      [state.activeUserId]: nextSnapshot,
    },
  };
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      ...EMPTY_SNAPSHOT,
      activeUserId: null,
      cartsByUser: {},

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
            return withUserSync(state, {
              items: state.items.map((i) =>
                i.id === existing.id && i.kind === 'PRODUCT'
                  ? { ...i, unitPrice: input.unitPrice, quantity: i.quantity + allowedAdd }
                  : i
              ),
              voucherDiscount: 0,
            });
          }

          const newItem: ProductCartItem = {
            ...input,
            quantity: allowedAdd,
            kind: 'PRODUCT',
            id: `prod_${input.productId}_${input.comboId ?? 'std'}`,
          };
          const hasBooking = state.items.some((i) => i.kind === 'BOOKING');
          return withUserSync(state, {
            items: [...state.items, newItem],
            deliveryMethod:
              state.items.length === 0 && !hasBooking ? 'HOME_DELIVERY' : state.deliveryMethod,
            voucherDiscount: 0,
          });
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
          return withUserSync(state, {
            items: [...filtered, newItem],
            deliveryMethod: 'PICKUP_AT_BRANCH',
          });
        }),

      updateProductQuantity: (itemId, quantity) =>
        set((state) => {
          if (quantity <= 0) {
            return withUserSync(state, {
              items: state.items.filter((i) => i.id !== itemId),
              voucherDiscount: 0,
            });
          }
          return withUserSync(state, {
            items: state.items.map((i) =>
              i.id === itemId && i.kind === 'PRODUCT' ? { ...i, quantity } : i
            ),
            voucherDiscount: 0,
          });
        }),

      syncCartWithCatalog: (liveProducts, liveServices, combos) =>
        set((state) => {
          const productMap = new Map(liveProducts.map((p) => [p.id, p]));
          const serviceMap = liveServices ? new Map(liveServices.map((s) => [s.id, s])) : null;
          const allocatedByProduct = new Map<string, number>();
          const nextItems: CartItem[] = [];

          for (const item of state.items) {
            if (item.kind !== 'PRODUCT') {
              if (serviceMap) {
                const liveSrv = serviceMap.get(item.serviceId);
                if (!liveSrv) continue;
                nextItems.push({
                  ...item,
                  serviceName: liveSrv.name,
                  imageUrl: liveSrv.imageUrl,
                  unitPrice: liveSrv.price,
                });
              } else {
                nextItems.push(item);
              }
              continue;
            }
            const live = productMap.get(item.productId);
            const liveMax = live ? getPurchasableStock(live) : 0;
            if (!live || liveMax <= 0) continue;

            const used = allocatedByProduct.get(item.productId) ?? 0;
            const remaining = Math.max(0, liveMax - used);
            if (remaining <= 0) continue;

            const clampedQty = Math.min(item.quantity, remaining);
            allocatedByProduct.set(item.productId, used + clampedQty);
            const nextComboId =
              combos && item.comboId && !combos.some((c) => c.id === item.comboId && c.productId === item.productId)
                ? undefined
                : item.comboId;
            const normalizedId = `prod_${item.productId}_${nextComboId ?? 'std'}`;
            const existingNormalized = nextItems.find(
              (x): x is ProductCartItem => x.kind === 'PRODUCT' && x.id === normalizedId
            );
            if (existingNormalized) {
              existingNormalized.quantity += clampedQty;
              existingNormalized.unitPrice = live.price;
              existingNormalized.name = live.name;
              existingNormalized.imageUrl = live.imageUrl;
            } else {
              nextItems.push({
                ...item,
                id: normalizedId,
                comboId: nextComboId,
                name: live.name,
                imageUrl: live.imageUrl,
                unitPrice: live.price,
                quantity: clampedQty,
              });
            }
          }

          return withUserSync(state, { items: nextItems, voucherDiscount: 0 });
        }),

      removeItem: (itemId) =>
        set((state) =>
          withUserSync(state, {
            items: state.items.filter((i) => i.id !== itemId),
            voucherDiscount: 0,
          })
        ),

      setDeliveryMethod: (deliveryMethod) => set((state) => withUserSync(state, { deliveryMethod })),
      setPickupBranchId: (pickupBranchId) => set((state) => withUserSync(state, { pickupBranchId })),
      applyVoucher: (voucherCode, voucherDiscount) =>
        set((state) => withUserSync(state, { voucherCode, voucherDiscount })),
      clearVoucher: () =>
        set((state) => withUserSync(state, { voucherCode: null, voucherDiscount: 0 })),

      clearCart: () =>
        set((state) => withUserSync(state, { ...EMPTY_SNAPSHOT })),

      loadUserCart: (userId) =>
        set((state) => {
          if (!userId) return state;
          const nextMap: Record<string, UserCartSnapshot> = { ...state.cartsByUser };

          if (state.activeUserId && state.activeUserId !== userId) {
            nextMap[state.activeUserId] = toSnapshot(state);
          }

          if (state.activeUserId === userId) {
            nextMap[userId] = toSnapshot(state);
            return { cartsByUser: nextMap };
          }

          const existingForUser = nextMap[userId];
          const hasGuestItems = !state.activeUserId && state.items.length > 0;
          const resolved: UserCartSnapshot =
            existingForUser && existingForUser.items.length > 0
              ? existingForUser
              : hasGuestItems
                ? toSnapshot(state)
                : existingForUser ?? { ...EMPTY_SNAPSHOT };

          nextMap[userId] = resolved;
          return {
            ...resolved,
            activeUserId: userId,
            cartsByUser: nextMap,
          };
        }),

      detachUserCart: () =>
        set((state) => {
          const nextMap: Record<string, UserCartSnapshot> = { ...state.cartsByUser };
          if (state.activeUserId) {
            nextMap[state.activeUserId] = toSnapshot(state);
          }
          return {
            ...EMPTY_SNAPSHOT,
            activeUserId: null,
            cartsByUser: nextMap,
          };
        }),
    }),
    { name: STORAGE_KEYS.CART, skipHydration: true }
  )
);
