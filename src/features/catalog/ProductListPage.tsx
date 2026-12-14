import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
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
import type { PetType, ProductCategory } from '@common/types';
import { catalogService } from '@services/catalog.service';

const CATEGORIES: Array<{ value: ProductCategory | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'FOOD', label: 'Thức ăn' },
  { value: 'ACCESSORY', label: 'Phụ kiện' },
  { value: 'HYGIENE', label: 'Vệ sinh' },
  { value: 'HEALTH', label: 'Sức khỏe' },
  { value: 'TOY', label: 'Đồ chơi' },
];

export default function ProductListPage() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<ProductCategory | 'ALL'>('ALL');
  const [petType, setPetType] = useState<PetType>('ALL');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc' | 'rating_desc'>('featured');
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(search, 250);

  const { data, isLoading } = useQuery({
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
  });

  return (
    <>
      <SeoHead
        title="Thức ăn & Phụ kiện Thú cưng Chính hãng"
        description="Mua sắm thức ăn hạt, pate, sữa tắm, đồ chơi và phụ kiện chó mèo chính hãng tại PetCare. Giảm thêm 10% khi nhận tại chi nhánh kèm lịch Spa."
        canonicalPath={ROUTES.PRODUCTS}
      />
      <Container className="py-8 space-y-6">
        <Breadcrumb items={[{ label: 'Phụ kiện & Thức ăn' }]} />
        <div className="space-y-1">
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-ink">
            Thức ăn &amp; Phụ kiện Thú cưng
          </h1>
          <p className="text-sm text-ink-muted">
            Chọn lọc {data?.total ?? 44} sản phẩm chính hãng — mua kèm lịch Spa giảm thêm 10% và miễn phí nhận tại chi nhánh.
          </p>
        </div>

        <Card className="space-y-4">
          <div className="grid gap-3 md:grid-cols-12">
            <div className="relative md:col-span-5">
              <Search className="pointer-events-none absolute left-3.5 top-3.5 w-4 h-4 text-zinc-400" />
              <Input
                placeholder="Tìm hạt Royal Canin, sữa tắm, cát mèo..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="pl-10"
              />
            </div>
            <select
              aria-label="Lọc theo loại thú cưng"
              value={petType}
              onChange={(e) => {
                setPetType(e.target.value as PetType);
                setPage(1);
              }}
              className="h-11 rounded-xl border border-surface-strong bg-white px-3 text-sm font-medium text-ink focus:border-ink focus:outline-none md:col-span-3"
            >
              <option value="ALL">Tất cả thú cưng</option>
              <option value="DOG">Dành cho Chó</option>
              <option value="CAT">Dành cho Mèo</option>
            </select>
            <select
              aria-label="Sắp xếp sản phẩm"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="h-11 rounded-xl border border-surface-strong bg-white px-3 text-sm font-medium text-ink focus:border-ink focus:outline-none md:col-span-4"
            >
              <option value="featured">Sắp xếp: Nổi bật</option>
              <option value="price_asc">Giá tăng dần</option>
              <option value="price_desc">Giá giảm dần</option>
              <option value="rating_desc">Đánh giá cao nhất</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <Button
                key={cat.value}
                size="sm"
                variant={category === cat.value ? 'primary' : 'secondary'}
                onClick={() => {
                  setCategory(cat.value);
                  setPage(1);
                }}
              >
                {cat.label}
              </Button>
            ))}
          </div>
        </Card>

        {isLoading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => <Skeleton key={i} className="h-80" />)}
          </div>
        ) : !data?.items.length ? (
          <EmptyState
            title="Không tìm thấy sản phẩm phù hợp"
            description="Hãy thử đổi từ khóa tìm kiếm hoặc bỏ bớt bộ lọc danh mục."
            action={<Button variant="primary" onClick={() => { setSearch(''); setCategory('ALL'); setPetType('ALL'); }}>Xóa bộ lọc</Button>}
          />
        ) : (
          <>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {data.items.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
            {data.totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-4">
                <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Trang trước
                </Button>
                <span className="px-3 text-sm font-semibold text-ink">
                  Trang {data.page} / {data.totalPages}
                </span>
                <Button variant="secondary" size="sm" disabled={page >= data.totalPages} onClick={() => setPage((p) => p + 1)}>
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
