import { API_ENDPOINTS, STORAGE_KEYS, paid } from '@common/constants';
import type {
  CatalogQuery,
  ComboPackage,
  MediaAttachmentItem,
  MediaAttachmentPayload,
  PaginatedResult,
  PetService,
  Product,
  ReviewItem,
} from '@common/types';
import { getStoredAuthUser, matchesVietnameseQuery } from '@common/utils';
import { apiRequest, USE_MOCK } from '@lib/apiClient';
import { mockAdminStore } from '@mocks/adminStore.mock';
import { MOCK_COMBOS } from '@mocks/combos.mock';

const delay = (ms = 180) => new Promise((r) => setTimeout(r, ms));

function readMockReviews(): ReviewItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.MOCK_REVIEWS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ReviewItem[]) : [];
  } catch {
    return [];
  }
}

function writeMockReviews(list: ReviewItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.MOCK_REVIEWS, JSON.stringify(list));
  } catch {
    // Ignore storage errors
  }
}

export const catalogService = {
  // Tools that need the whole catalog must not truncate it at the API's page limit.
  async completeCatalog(): Promise<PaginatedResult<Product>> {
    const first = await catalogService.getProducts({ page: 1, pageSize: 200 });
    const byId = new Map(first.items.map(item => [item.id, item]));
    for (let page = 2; page <= first.totalPages; page++) {
      const next = await catalogService.getProducts({ page, pageSize: 200 });
      for (const item of next.items) byId.set(item.id, item);
    }
    if (byId.size !== first.total) throw new Error('Danh mục đã thay đổi, vui lòng tải lại.');
    return { ...first, items: [...byId.values()], totalPages: 1, pageSize: byId.size };
  },

  async getProducts(query: CatalogQuery = {}): Promise<PaginatedResult<Product>> {
    if (!USE_MOCK) {
      const params = new URLSearchParams();
      Object.entries(query).forEach(([k, v]) => {
        if (v !== undefined && v !== '') params.set(k, String(v));
      });
      return apiRequest<PaginatedResult<Product>>(`${API_ENDPOINTS.CATALOG.PRODUCTS}?${params.toString()}`);
    }

    await delay();
    let list = [...mockAdminStore.getProducts()];

    if (query.search) {
      list = list.filter((p) =>
        matchesVietnameseQuery(`${p.name} ${p.brand} ${p.shortDescription} ${p.sku}`, query.search!)
      );
    }
    if (query.category && query.category !== 'ALL') {
      list = list.filter((p) => p.category === query.category);
    }
    if (query.petType && query.petType !== 'ALL') {
      list = list.filter((p) => p.petType === query.petType || p.petType === 'ALL');
    }
    if (typeof query.minPrice === 'number') {
      list = list.filter((p) => p.price >= query.minPrice!);
    }
    if (typeof query.maxPrice === 'number') {
      list = list.filter((p) => p.price <= query.maxPrice!);
    }
    if (query.isFlashSale) {
      list = list.filter((p) => Boolean(p.isFlashSale));
    }

    if (query.sortBy === 'newest') {
      list.sort((a, b) => (Date.parse(b.createdAt ?? '') || 0) - (Date.parse(a.createdAt ?? '') || 0));
    }
    if (query.sortBy === 'best_selling') {
      const sold = new Map<string, number>();
      for (const order of mockAdminStore.getAllOrders()) {
        if (order.refundStatus || !['PAID', 'COMPLETED', 'PROCESSING'].includes(order.status) || !paid(order)) continue;
        for (const { productId, quantity } of order.productItems) {
          sold.set(productId, (sold.get(productId) ?? 0) + quantity);
        }
      }
      list.sort((a, b) => (sold.get(b.id) ?? 0) - (sold.get(a.id) ?? 0));
    }
    if (query.sortBy === 'price_asc') list.sort((a, b) => a.price - b.price);
    if (query.sortBy === 'price_desc') list.sort((a, b) => b.price - a.price);
    if (query.sortBy === 'rating_desc') list.sort((a, b) => b.ratingAvg - a.ratingAvg);

    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 12;
    const start = (page - 1) * pageSize;

    return {
      items: list.slice(start, start + pageSize),
      total: list.length,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(list.length / pageSize)),
    };
  },

  async getProductBySlug(slug: string): Promise<Product | null> {
    if (!USE_MOCK) {
      return apiRequest<Product>(API_ENDPOINTS.CATALOG.PRODUCT_BY_SLUG(slug));
    }
    await delay(120);
    return mockAdminStore.getProducts().find((p) => p.slug === slug) ?? null;
  },

  async getServices(): Promise<PetService[]> {
    if (!USE_MOCK) {
      return apiRequest<PetService[]>(API_ENDPOINTS.CATALOG.SERVICES);
    }
    await delay(150);
    return mockAdminStore.getServices();
  },

  async getServiceBySlug(slug: string): Promise<PetService | null> {
    if (!USE_MOCK) {
      return apiRequest<PetService>(API_ENDPOINTS.CATALOG.SERVICE_BY_SLUG(slug));
    }
    await delay(120);
    return mockAdminStore.getServices().find((s) => s.slug === slug) ?? null;
  },

  async getCombos(): Promise<ComboPackage[]> {
    if (!USE_MOCK) {
      return apiRequest<ComboPackage[]>(API_ENDPOINTS.CATALOG.COMBOS);
    }
    await delay(120);
    return MOCK_COMBOS;
  },

  async getReviews(targetType: 'PRODUCT' | 'SERVICE', targetId: string): Promise<ReviewItem[]> {
    if (!USE_MOCK) {
      const params = new URLSearchParams({ targetType, targetId });
      return apiRequest<ReviewItem[]>(`${API_ENDPOINTS.CATALOG.REVIEWS}?${params.toString()}`);
    }
    await delay(80);
    return readMockReviews().filter(
      (r) => r.targetType === targetType && r.targetId === targetId
    );
  },

  async getMyReviews(): Promise<ReviewItem[]> {
    if (!USE_MOCK) {
      return apiRequest<ReviewItem[]>(API_ENDPOINTS.CATALOG.MY_REVIEWS);
    }
    await delay(80);
    const currentUser = getStoredAuthUser();
    if (!currentUser) return [];
    return readMockReviews().filter((r) => r.userId === currentUser.id);
  },

  async createReview(payload: {
    targetType: 'PRODUCT' | 'SERVICE';
    targetId: string;
    orderId?: string;
    rating: number;
    comment: string;
    media?: MediaAttachmentPayload[];
  }): Promise<ReviewItem> {
    if (!USE_MOCK) {
      return apiRequest<ReviewItem>(API_ENDPOINTS.CATALOG.REVIEWS, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }
    await delay(120);
    const currentUser = getStoredAuthUser();
    const mockMedia: MediaAttachmentItem[] = (payload.media ?? []).map((m) => ({
      objectKey: m.objectKey,
      url: m.url || m.objectKey,
      mediaType: m.contentType?.startsWith('video/') ? 'VIDEO' : 'IMAGE',
      contentType: m.contentType,
      fileName: m.fileName,
      fileSize: m.fileSize,
    }));
    const created: ReviewItem = {
      id: `rev_${Date.now()}`,
      userId: currentUser?.id,
      orderId: payload.orderId ?? null,
      targetType: payload.targetType,
      targetId: payload.targetId,
      authorName: currentUser?.fullName || 'Khách hàng PetCare',
      rating: payload.rating,
      comment: payload.comment.trim(),
      verifiedPurchase: true,
      media: mockMedia,
      createdAt: new Date().toISOString(),
    };
    writeMockReviews([created, ...readMockReviews()]);
    return created;
  },

  async updateReview(
    reviewId: string,
    payload: { rating: number; comment: string; media?: MediaAttachmentPayload[] }
  ): Promise<ReviewItem> {
    if (!USE_MOCK) {
      return apiRequest<ReviewItem>(API_ENDPOINTS.CATALOG.REVIEW_BY_ID(reviewId), {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    }
    await delay(100);
    const list = readMockReviews();
    const idx = list.findIndex((r) => r.id === reviewId);
    if (idx < 0) throw new Error('Không tìm thấy đánh giá cần chỉnh sửa.');
    const nextMedia =
      payload.media !== undefined
        ? payload.media.map((m) => ({
            objectKey: m.objectKey,
            url: m.url || m.objectKey,
            mediaType: (m.contentType?.startsWith('video/') ? 'VIDEO' : 'IMAGE') as 'IMAGE' | 'VIDEO',
            contentType: m.contentType,
            fileName: m.fileName,
            fileSize: m.fileSize,
          }))
        : list[idx].media;
    const updated: ReviewItem = {
      ...list[idx],
      rating: payload.rating,
      comment: payload.comment.trim(),
      media: nextMedia,
    };
    const next = [...list];
    next[idx] = updated;
    writeMockReviews(next);
    return updated;
  },

  async deleteReview(reviewId: string): Promise<void> {
    if (!USE_MOCK) {
      await apiRequest<void>(API_ENDPOINTS.CATALOG.REVIEW_BY_ID(reviewId), {
        method: 'DELETE',
      });
      return;
    }
    await delay(100);
    writeMockReviews(readMockReviews().filter((r) => r.id !== reviewId));
  },
};
