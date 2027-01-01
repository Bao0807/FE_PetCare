import type { Branch, ComboPackage, PaginatedResult, PetService, Product } from '@common/types';
import { MOCK_BRANCHES } from '@mocks/branches.mock';
import { MOCK_COMBOS } from '@mocks/combos.mock';
import { MOCK_PRODUCTS } from '@mocks/products.mock';
import { MOCK_SERVICES } from '@mocks/services.mock';

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8080/api'
).replace(/\/+$/, '');
const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK === 'true';

async function serverGet<T>(path: string, revalidate = 300): Promise<T | null> {
  if (USE_MOCK || !API_BASE) return null;
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      next: { revalidate },
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function getServerProducts(params?: {
  page?: number;
  pageSize?: number;
  sortBy?: string;
  isFlashSale?: boolean;
}): Promise<PaginatedResult<Product>> {
  const page = params?.page ?? 1;
  const pageSize = params?.pageSize ?? 24;
  const sp = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  if (params?.sortBy) sp.set('sortBy', params.sortBy);
  if (params?.isFlashSale) sp.set('isFlashSale', 'true');

  const live = await serverGet<PaginatedResult<Product>>(`/products?${sp.toString()}`, 300);
  if (live && Array.isArray(live.items)) {
    return live;
  }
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

export async function getServerProductBySlug(slug: string): Promise<Product | null> {
  const encoded = encodeURIComponent(slug);
  const live = await serverGet<Product>(`/products/${encoded}`, 300);
  if (live) return live;
  return MOCK_PRODUCTS.find((p) => p.slug === slug) ?? null;
}

export async function getServerServices(): Promise<PetService[]> {
  const live = await serverGet<PetService[]>('/services', 300);
  if (live && Array.isArray(live)) return live;
  return MOCK_SERVICES;
}

export async function getServerServiceBySlug(slug: string): Promise<PetService | null> {
  const encoded = encodeURIComponent(slug);
  const live = await serverGet<PetService>(`/services/${encoded}`, 300);
  if (live) return live;
  return MOCK_SERVICES.find((s) => s.slug === slug) ?? null;
}

export async function getServerBranches(): Promise<Branch[]> {
  const live = await serverGet<Branch[]>('/branches', 600);
  if (live && Array.isArray(live)) return live;
  return MOCK_BRANCHES;
}

export async function getServerBranchBySlug(slug: string): Promise<Branch | null> {
  const encoded = encodeURIComponent(slug);
  const live = await serverGet<Branch>(`/branches/${encoded}`, 600);
  if (live) return live;
  return MOCK_BRANCHES.find((b) => b.slug === slug) ?? null;
}

export async function getServerCombos(): Promise<ComboPackage[]> {
  const live = await serverGet<ComboPackage[]>('/combos', 300);
  if (live && Array.isArray(live)) return live;
  return MOCK_COMBOS;
}

export async function getServerAllProductSlugs(): Promise<string[] | null> {
  const pageSize = 200;
  const first = await serverGet<PaginatedResult<Product>>(
    `/products?page=1&pageSize=${pageSize}&sortBy=newest`,
    600
  );
  if (!first || !Array.isArray(first.items)) return null;
  const pages = Math.max(1, first.totalPages ?? Math.ceil((first.total || first.items.length) / pageSize));
  const items = [...first.items];
  for (let p = 2; p <= pages; p++) {
    const next = await serverGet<PaginatedResult<Product>>(
      `/products?page=${p}&pageSize=${pageSize}&sortBy=newest`,
      600
    );
    if (!next || !Array.isArray(next.items) || !next.items.length) break;
    items.push(...next.items);
  }
  return [...new Set(items.map((i) => i.slug).filter(Boolean))];
}
