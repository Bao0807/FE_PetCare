'use client';

import { saleRefresh } from '@common/utils/discount';
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, ShoppingBag } from 'lucide-react';
import { useSearchParams } from '@lib/router-compat';
import {
  Breadcrumb,
  Button,
  Card,
  Container,
  EmptyState,
  Input,
  ProductCard,
  SeoHead,
  Skeleton,
} from '@common/components';
import { ROUTES } from '@common/constants';
import { useDebounce } from '@common/hooks';
import type { CatalogQuery, PaginatedResult, PetType, Product, ProductCategory } from '@common/types';
import { catalogService } from '@services/catalog.service';

const CATEGORIES: Array<{ value: ProductCategory | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'FOOD', label: 'Thức ăn' },
  { value: 'ACCESSORY', label: 'Phụ kiện' },
  { value: 'HYGIENE', label: 'Vệ sinh' },
  { value: 'HEALTH', label: 'Sức khỏe' },
  { value: 'TOY', label: 'Đồ chơi' },
];

export interface ProductListPageProps {
  initialProducts?: PaginatedResult<Product>;
}

export default function ProductListPage({ initialProducts }: ProductListPageProps = {}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') ?? '';
  const [search, setSearch] = useState(initialQuery);
  const [category, setCategory] = useState<ProductCategory | 'ALL'>('ALL');
  const [petType, setPetType] = useState<PetType>('ALL');
  const [sortBy, setSortBy] = useState<NonNullable<CatalogQuery['sortBy']>>('featured');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const paramQ = searchParams.get('q') ?? '';
    if (paramQ !== search) {
      setSearch(paramQ);
      setPage(1);
    }
  }, [searchParams]);

  const debouncedSearch = useDebounce(search, 250);
  const isDefaultFilter =
    !debouncedSearch && category === 'ALL' && petType === 'ALL' && sortBy === 'featured' && page === 1;

  const { data, isLoading, isError, refetch } = useQuery({
    refetchInterval: q => saleRefresh(q.state.data?.items),
    staleTime: isDefaultFilter && initialProducts ? 15_000 : 0,
    refetchOnWindowFocus: true,
    queryKey: ['products', { debouncedSearch, category, petType, sortBy, page }],
    queryFn: () =>
      catalogService.getProducts({
        search: debouncedSearch,
        category,
        petType,
        sortBy,
        page,
        pageSize: 12,
      }),
    initialData: isDefaultFilter ? initialProducts : undefined,
  });

  const handlePageChange = (nextPage: number) => {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleClearFilters = () => {
    setSearch('');
    setCategory('ALL');
    setPetType('ALL');
    setPage(1);
    if (searchParams.has('q')) {
      setSearchParams({});
    }
  };

  return (
    <>
      <SeoHead
        title="Thức ăn & Phụ kiện Thú cưng Chính hãng"
        description="Mua sắm thức ăn hạt, pate, sữa tắm, đồ chơi và phụ kiện chó mèo chính hãng tại PetCare. Giảm thêm 10% khi nhận tại chi nhánh kèm lịch Spa."
        canonicalPath={ROUTES.PRODUCTS}
      />
      <Container className="py-6 sm:py-8 space-y-5 sm:space-y-6">
        <Breadcrumb items={[{ label: 'Phụ kiện & Thức ăn' }]} />
        <h1 className="inline-flex items-center gap-2.5 sm:gap-3 font-serif text-2xl sm:text-4xl font-semibold tracking-tight text-ink">
          <ShoppingBag className="w-6 h-6 sm:w-8 sm:h-8 text-ink shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>Thức ăn &amp; Phụ kiện Thú cưng</span>
        </h1>

        <Card className="space-y-4">
          <div className="grid gap-3 md:grid-cols-12">
            <div className="relative md:col-span-5">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 z-10 size-4 -translate-y-1/2 text-zinc-500" />
              <Input
                id="product-search"
                name="search"
                aria-label="Tìm kiếm sản phẩm"
                placeholder="Tìm hạt Royal Canin, sữa tắm, cát mèo..."
                value={search}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearch(val);
                  setPage(1);
                  if (!val && searchParams.has('q')) {
                    setSearchParams({}, { replace: true });
                  }
                }}
                className="pl-10"
              />
            </div>
            <select
              id="product-pet-type"
              name="petType"
              aria-label="Lọc theo loại thú cưng"
              value={petType}
              onChange={(e) => {
                setPetType(e.target.value as PetType);
                setPage(1);
              }}
              className="h-11 rounded-xl border border-surface-strong bg-white px-3 text-base sm:text-sm font-medium text-ink focus:border-ink focus:outline-none md:col-span-3"
            >
              <option value="ALL">Tất cả thú cưng</option>
              <option value="DOG">Dành cho Chó</option>
              <option value="CAT">Dành cho Mèo</option>
            </select>
            <select
              id="product-sort-by"
              name="sortBy"
              aria-label="Sắp xếp sản phẩm"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as typeof sortBy);
                setPage(1);
              }}
              className="h-11 rounded-xl border border-surface-strong bg-white px-3 text-base sm:text-sm font-medium text-ink focus:border-ink focus:outline-none md:col-span-4"
            >
              <option value="featured">Sắp xếp: Nổi bật</option>
              <option value="newest">Mới nhất</option>
              <option value="best_selling">Bán chạy nhất</option>
              <option value="price_asc">Giá tăng dần</option>
              <option value="price_desc">Giá giảm dần</option>
              <option value="rating_desc">Đánh giá cao nhất</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => {
              const active = category === cat.value;
              return (
                <button
                  key={cat.value}
                  aria-pressed={active}
                  type="button"
                  onClick={() => {
                    setCategory(cat.value);
                    setPage(1);
                  }}
                  className={
                    active
                      ? 'inline-flex min-h-10 shrink-0 items-center justify-center rounded-full border border-primary bg-white px-4 py-1.5 font-heading text-xs sm:text-sm font-semibold text-primary ring-1 ring-primary shadow-sm transition-all duration-150 cursor-pointer active:scale-[0.98]'
                      : 'inline-flex min-h-10 shrink-0 items-center justify-center rounded-full border border-surface-strong bg-white px-4 py-1.5 font-heading text-xs sm:text-sm font-semibold text-ink hover:border-primary hover:text-primary transition-all duration-150 cursor-pointer active:scale-[0.98]'
                  }
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </Card>

        {isLoading ? (
          <div className="grid grid-cols-1 min-[350px]:grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => <Skeleton key={i} className="h-80" />)}
          </div>
          ) : isError && !data ? (
            <EmptyState title="Chưa tải được sản phẩm" description="Vui lòng kiểm tra kết nối và thử lại."
              action={<Button variant="secondary" onClick={() => void refetch()}>Thử lại</Button>} />
        ) : !data?.items.length ? (
          <EmptyState
            title="Không tìm thấy sản phẩm phù hợp"
            description="Hãy thử đổi từ khóa tìm kiếm hoặc bỏ bớt bộ lọc danh mục."
            action={<Button variant="secondary" onClick={handleClearFilters}>Xóa bộ lọc</Button>}
          />
        ) : (
          <>
            <div className="grid grid-cols-1 min-[350px]:grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
              {data.items.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
            {data.totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-4">
                <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => handlePageChange(page - 1)}>
                  Trang trước
                </Button>
                <span className="px-3 text-sm font-semibold text-ink">
                  Trang {data.page} / {data.totalPages}
                </span>
                <Button variant="secondary" size="sm" disabled={page >= data.totalPages} onClick={() => handlePageChange(page + 1)}>
                  Trang sau
                </Button>
              </div>
            )}
          </>
        )}
      </Container>
    </>
  );
}
