'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RotateCcw, Scissors, Search } from 'lucide-react';
import { useSearchParams } from '@lib/router-compat';
import { Breadcrumb, Button, Card, Container, EmptyState, Input, SeoHead, ServiceCard, Skeleton } from '@common/components';
import { ROUTES } from '@common/constants';
import type { Branch, PetService, PetType, ServiceCategory } from '@common/types';
import { cn, matchesVietnameseQuery } from '@common/utils';
import { branchService } from '@services/branch.service';
import { catalogService } from '@services/catalog.service';

const categories = {
  ALL: 'Tất cả',
  SPA: 'Spa',
  GROOMING: 'Cắt tỉa',
  VET_CHECKUP: 'Khám thú y',
  VACCINATION: 'Tiêm phòng',
  HOTEL: 'Khách sạn',
} satisfies Record<ServiceCategory | 'ALL', string>;

const selectStyle = 'h-11 w-full min-w-0 truncate rounded-xl border border-surface-strong bg-white px-2 text-sm font-medium text-ink focus:border-ink sm:px-3';

export interface ServiceListPageProps {
  initialServices?: PetService[];
  initialBranches?: Branch[];
}

export default function ServiceListPage({
  initialServices,
  initialBranches,
}: ServiceListPageProps = {}) {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [category, setCategory] = useState('ALL');
  const [petType, setPetType] = useState<PetType>('ALL');
  const [branchId, setBranchId] = useState('');
  const [sortBy, setSortBy] = useState('default');
  const { data: services = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['services'],
    queryFn: () => catalogService.getServices(),
    initialData: initialServices,
  });
  const { data: branches = [], isError: branchError } = useQuery({
    queryKey: ['branches'],
    queryFn: () => branchService.getBranches(),
    initialData: initialBranches,
  });

  useEffect(() => {
    setSearch(params.get('q') ?? '');
  }, [params]);

  const branch = branches.find(b => b.id === branchId);
  const filtered = services.filter(service => {
    if (category !== 'ALL' && service.category !== category) return false;
    if (petType !== 'ALL' && service.petType !== 'ALL' && service.petType !== petType) return false;
    if (branch && !branch.servicesAvailable.includes(service.id)) return false;
    const pets = service.petType === 'DOG' ? 'chó' : service.petType === 'CAT' ? 'mèo' : 'chó mèo';
    return matchesVietnameseQuery(
      [service.name, categories[service.category], service.shortDescription, pets].join(' '), search
    );
  });
  if (sortBy === 'price_asc') filtered.sort((a, b) => a.price - b.price);
  if (sortBy === 'price_desc') filtered.sort((a, b) => b.price - a.price);
  if (sortBy === 'duration_asc') filtered.sort((a, b) => a.durationMinutes - b.durationMinutes);
  if (sortBy === 'rating_desc') filtered.sort((a, b) => b.ratingAvg - a.ratingAvg || b.reviewCount - a.reviewCount);

  const hasFilters = Boolean(search || branchId || category !== 'ALL' || petType !== 'ALL' || sortBy !== 'default');
  function updateSearch(value: string) {
    setSearch(value);
    if (!value && params.has('q')) {
      const next = new URLSearchParams(params);
      next.delete('q');
      setParams(next, { replace: true });
    }
  }

  function clearFilters() {
    updateSearch('');
    setCategory('ALL');
    setPetType('ALL');
    setBranchId('');
    setSortBy('default');
  }

  return (
    <>
      <SeoHead
        title="Dịch vụ Spa, Cắt tỉa & Khám Thú y Định kỳ"
        description="Danh mục dịch vụ chăm sóc thú cưng tiêu chuẩn tại 4 chi nhánh PetCare: tắm thảo dược, cắt tỉa Hàn Quốc, tiêm phòng và khách sạn thú cưng."
        canonicalPath={ROUTES.SERVICES}
      />
      <Container className="space-y-5 py-6 sm:space-y-6 sm:py-8">
        <Breadcrumb items={[{ label: 'Dịch vụ chăm sóc' }]} />
        <h1 className="inline-flex items-center gap-3 font-serif text-2xl sm:text-4xl font-semibold tracking-tight text-ink">
          <Scissors className="w-7 h-7 sm:w-8 sm:h-8 text-ink shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>Dịch vụ Spa &amp; Thú y</span>
        </h1>
        <Card role="search" aria-label="Tìm và lọc dịch vụ" className="space-y-4">
          <div className="grid min-w-0 gap-3 min-[360px]:grid-cols-2 lg:grid-cols-12">
            <div className="relative min-w-0 min-[360px]:col-span-2 sm:col-span-1 lg:col-span-4">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 z-10 size-4 -translate-y-1/2 text-zinc-500" />
              <Input id="service-search" type="search" aria-label="Tìm kiếm dịch vụ" className="pl-10"
                placeholder="Tìm spa, cắt tỉa…" value={search} onChange={e => updateSearch(e.target.value)} />
            </div>
            <select id="service-branch" aria-label="Lọc theo chi nhánh" value={branch?.id ?? ''}
              disabled={!branches.length} onChange={e => setBranchId(e.target.value)}
              className={cn(selectStyle, 'min-[360px]:col-span-2 sm:col-span-1 lg:col-span-3')}>
              <option value="">{branchError ? 'Không tải được chi nhánh' : 'Tất cả chi nhánh'}</option>
              {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <select id="service-pet-type" aria-label="Lọc theo loại thú cưng" value={petType}
              onChange={e => setPetType(e.target.value as PetType)} className={cn(selectStyle, 'lg:col-span-2')}>
              <option value="ALL">Mọi thú cưng</option>
              <option value="DOG">Dành cho chó</option>
              <option value="CAT">Dành cho mèo</option>
            </select>
            <select id="service-sort-by" aria-label="Sắp xếp dịch vụ" value={sortBy}
              onChange={e => setSortBy(e.target.value)} className={cn(selectStyle, 'lg:col-span-3')}>
              <option value="default">Sắp xếp</option>
              <option value="price_asc">Giá tăng dần</option>
              <option value="price_desc">Giá giảm dần</option>
              <option value="rating_desc">Đánh giá cao</option>
              <option value="duration_asc">Ngắn nhất</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div role="group" aria-label="Nhóm dịch vụ" className="grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto sm:flex-wrap">
              {Object.entries(categories).map(([value, label]) => (
                <button key={value} type="button" aria-pressed={value === category} onClick={() => setCategory(value)}
                  className={cn('min-h-10 rounded-full border py-1.5 text-xs font-semibold transition-colors sm:px-4 sm:text-sm',
                    value === category ? 'border-primary text-primary ring-1 ring-primary' : 'border-surface-strong text-ink hover:border-primary hover:text-primary')}>
                  {label}
                </button>
              ))}
            </div>
            <div className="flex w-full items-center justify-between gap-4 text-sm text-ink-muted sm:w-auto">
              {!isLoading && !isError && <span role="status">{filtered.length} dịch vụ</span>}
              {hasFilters && <button type="button" className="inline-flex items-center gap-1.5 py-2 -my-2 font-semibold text-primary hover:underline" onClick={clearFilters}>
                <RotateCcw className="size-4" aria-hidden="true" /> Đặt lại
              </button>}
            </div>
          </div>
        </Card>
        {isLoading ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} className="h-80" />)}
          </div>
        ) : isError ? (
          <EmptyState title="Không tải được danh sách dịch vụ" description="Vui lòng kiểm tra kết nối và thử lại."
            action={<Button variant="secondary" onClick={() => void refetch()}>Thử lại</Button>} />
        ) : !filtered.length ? (
          <EmptyState title="Không tìm thấy dịch vụ phù hợp" description="Thử từ khóa khác hoặc bỏ bớt bộ lọc."
            icon={<Search className="size-6" aria-hidden="true" />} />
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((service) => (
              <ServiceCard key={service.id} service={service} branchId={branch?.id} />
            ))}
          </div>
        )}
      </Container>
    </>
  );
}
