import type { Branch, ComboPackage, PaginatedResult, PetService, Product } from '@common/types';
import { MOCK_BRANCHES } from '@mocks/branches.mock';
import { MOCK_COMBOS } from '@mocks/combos.mock';
import { MOCK_PRODUCTS } from '@mocks/products.mock';
import { MOCK_SERVICES } from '@mocks/services.mock';

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8080/api'
).replace(/\/+$/, '');
const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK === 'true';

export interface ServerLookupResult<T> {
  data: T | null;
  notFound: boolean;
}

async function serverGetWithStatus<T>(
  path: string,
  revalidate = 300
): Promise<{ data: T | null; status: number | null }> {
  if (USE_MOCK || !API_BASE) return { data: null, status: null };
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      next: { revalidate },
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return { data: null, status: res.status };
    return { data: (await res.json()) as T, status: res.status };
  } catch {
    return { data: null, status: null };
  }
}

export async function getServerProducts(params?: {
  page?: number;
  pageSize?: number;
  sortBy?: string;
  petType?: Product['petType'];
  isFlashSale?: boolean;
}): Promise<PaginatedResult<Product> | undefined> {
  const page = params?.page ?? 1;
  const pageSize = params?.pageSize ?? 24;
  const sp = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  if (params?.petType && params.petType !== 'ALL') sp.set('petType', params.petType);
  if (params?.sortBy) sp.set('sortBy', params.sortBy);
  if (params?.isFlashSale) sp.set('isFlashSale', 'true');

  if (USE_MOCK) {
    const source = params?.isFlashSale
      ? MOCK_PRODUCTS.filter((p) => Boolean(p.isFlashSale))
      : MOCK_PRODUCTS;
    const start = (page - 1) * pageSize;
    return {
      items: source.slice(start, start + pageSize),
      total: source.length,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(source.length / pageSize)),
    };
  }

  const { data } = await serverGetWithStatus<PaginatedResult<Product>>(
    `/products?${sp.toString()}`,
    300
  );
  return data && Array.isArray(data.items) ? data : undefined;
}

export async function getServerProductBySlug(slug: string): Promise<ServerLookupResult<Product>> {
  if (USE_MOCK) {
    const found = MOCK_PRODUCTS.find((p) => p.slug === slug) ?? null;
    return { data: found, notFound: !found };
  }
  const encoded = encodeURIComponent(slug);
  const { data, status } = await serverGetWithStatus<Product>(`/products/${encoded}`, 300);
  if (data) return { data, notFound: false };
  return { data: null, notFound: status === 404 };
}

export async function getServerServices(): Promise<PetService[] | undefined> {
  if (USE_MOCK) return MOCK_SERVICES;
  const { data } = await serverGetWithStatus<PetService[]>('/services', 300);
  return data && Array.isArray(data) ? data : undefined;
}

export async function getServerServiceBySlug(slug: string): Promise<ServerLookupResult<PetService>> {
  if (USE_MOCK) {
    const found = MOCK_SERVICES.find((s) => s.slug === slug) ?? null;
    return { data: found, notFound: !found };
  }
  const encoded = encodeURIComponent(slug);
  const { data, status } = await serverGetWithStatus<PetService>(`/services/${encoded}`, 300);
  if (data) return { data, notFound: false };
  return { data: null, notFound: status === 404 };
}

export async function getServerBranches(): Promise<Branch[] | undefined> {
  if (USE_MOCK) return MOCK_BRANCHES;
  const { data } = await serverGetWithStatus<Branch[]>('/branches', 600);
  return data && Array.isArray(data) ? data : undefined;
}

export async function getServerBranchBySlug(slug: string): Promise<ServerLookupResult<Branch>> {
  if (USE_MOCK) {
    const found = MOCK_BRANCHES.find((b) => b.slug === slug) ?? null;
    return { data: found, notFound: !found };
  }
  const encoded = encodeURIComponent(slug);
  const { data, status } = await serverGetWithStatus<Branch>(`/branches/${encoded}`, 600);
  if (data) return { data, notFound: false };
  return { data: null, notFound: status === 404 };
}

export async function getServerCombos(): Promise<ComboPackage[] | undefined> {
  if (USE_MOCK) return MOCK_COMBOS;
  const { data } = await serverGetWithStatus<ComboPackage[]>('/combos', 300);
  return data && Array.isArray(data) ? data : undefined;
}

export async function getServerAllProductSlugs(): Promise<string[] | null> {
  if (USE_MOCK) {
    return [...new Set(MOCK_PRODUCTS.map((p) => p.slug).filter(Boolean))];
  }
  const pageSize = 200;
  const { data: first } = await serverGetWithStatus<PaginatedResult<Product>>(
    `/products?page=1&pageSize=${pageSize}&sortBy=newest`,
    600
  );
  if (!first || !Array.isArray(first.items)) return null;
  const pages = Math.max(
    1,
    first.totalPages ?? Math.ceil((first.total || first.items.length) / pageSize)
  );
  const items = [...first.items];
  for (let p = 2; p <= pages; p++) {
    const { data: next } = await serverGetWithStatus<PaginatedResult<Product>>(
      `/products?page=${p}&pageSize=${pageSize}&sortBy=newest`,
      600
    );
    if (!next || !Array.isArray(next.items) || !next.items.length) return null;
    items.push(...next.items);
  }
  return [...new Set(items.map((i) => i.slug).filter(Boolean))];
}
