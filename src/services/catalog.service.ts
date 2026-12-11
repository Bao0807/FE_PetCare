import { API_ENDPOINTS } from '@common/constants';
import type {
  CatalogQuery,
  ComboPackage,
  PaginatedResult,
  PetService,
  Product,
} from '@common/types';
import { apiRequest, USE_MOCK } from '@lib/apiClient';
import { MOCK_COMBOS } from '@mocks/combos.mock';
import { MOCK_PRODUCTS } from '@mocks/products.mock';
import { MOCK_SERVICES } from '@mocks/services.mock';

const delay = (ms = 180) => new Promise((r) => setTimeout(r, ms));

export const catalogService = {
  async getProducts(query: CatalogQuery = {}): Promise<PaginatedResult<Product>> {
    if (!USE_MOCK) {
      const params = new URLSearchParams();
      Object.entries(query).forEach(([k, v]) => {
        if (v !== undefined && v !== '') params.set(k, String(v));
      });
      return apiRequest<PaginatedResult<Product>>(`${API_ENDPOINTS.CATALOG.PRODUCTS}?${params.toString()}`);
    }

    await delay();
    let list = [...MOCK_PRODUCTS];

    if (query.search) {
      const q = query.search.toLowerCase().trim();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.shortDescription.toLowerCase().includes(q)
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
    return MOCK_PRODUCTS.find((p) => p.slug === slug) ?? null;
  },

  async getServices(): Promise<PetService[]> {
    if (!USE_MOCK) {
      return apiRequest<PetService[]>(API_ENDPOINTS.CATALOG.SERVICES);
    }
    await delay(150);
    return MOCK_SERVICES;
  },

  async getServiceBySlug(slug: string): Promise<PetService | null> {
    if (!USE_MOCK) {
      return apiRequest<PetService>(API_ENDPOINTS.CATALOG.SERVICE_BY_SLUG(slug));
    }
    await delay(120);
    return MOCK_SERVICES.find((s) => s.slug === slug) ?? null;
  },

  async getCombos(): Promise<ComboPackage[]> {
    if (!USE_MOCK) {
      return apiRequest<ComboPackage[]>(API_ENDPOINTS.CATALOG.COMBOS);
    }
    await delay(120);
    return MOCK_COMBOS;
  },
};
