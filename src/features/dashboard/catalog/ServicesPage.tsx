'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from '@lib/router-compat';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import {
  BellRing,
  Clock,
  Edit2,
  MapPin,
  Plus,
  Scissors,
  Search,
  Sparkles,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@common/components';
import type { PetService, PetType, ServiceCategory, ServiceUpsertPayload } from '@common/types';
import { formatCurrency, matchesVietnameseQuery, resolveImageUrl } from '@common/utils';
import { adminService } from '@services/admin.service';
import { branchService } from '@services/branch.service';
import { catalogService } from '@services/catalog.service';
import { R2ImageUploader, type ImagePresetOption } from '../components/R2ImageUploader';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Checkbox,
  DataTable,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  ErrorState,
  QuickFilterCards,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TableSkeleton,
  type DashboardColumnDef,
  type QuickFilterCardItem,
} from '../components/ui';

const SERVICE_CATEGORY_LABELS: Record<ServiceCategory, string> = {
  SPA: 'Tắm & Thư giãn Spa',
  GROOMING: 'Cắt tỉa Tạo kiểu',
  VET_CHECKUP: 'Khám Thú y định kỳ',
  VACCINATION: 'Tiêm phòng Vaccine',
  HOTEL: 'Khách sạn Thú cưng',
};

const SERVICE_IMAGE_PRESETS: ImagePresetOption[] = [
  { label: 'Grooming Hàn Quốc', url: '/images/srv-grooming-korean.webp' },
  { label: 'Chăm sóc thú con', url: '/images/srv-puppy-care.webp' },
  { label: 'Spa Thú y', url: '/images/banner-spa-hero.webp' },
  { label: 'Combo Tiết kiệm', url: '/images/shop-combo.webp' },
];

const optionalPositiveInt = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? undefined : Number(v)),
  z.number().int('Phải là số nguyên').positive('Phải lớn hơn 0').optional()
);

const serviceFormSchema = z.object({
  name: z.string().trim().min(3, 'Nhập tên dịch vụ tối thiểu 3 ký tự'),
  category: z.enum(['SPA', 'GROOMING', 'VET_CHECKUP', 'VACCINATION', 'HOTEL']),
  petType: z.enum(['DOG', 'CAT', 'ALL']),
  durationMinutes: z.coerce.number().int().min(15, 'Thời lượng tối thiểu 15 phút'),
  price: z.coerce.number().min(10000, 'Giá dịch vụ tối thiểu 10.000đ'),
  originalPrice: optionalPositiveInt,
  reminderCycleDays: optionalPositiveInt,
  imageUrl: z.string().trim().min(1, 'Chọn hoặc tải ảnh dịch vụ'),
  imageObjectKey: z.string().nullable().optional(),
  shortDescription: z.string().trim().min(5, 'Nhập mô tả ngắn tối thiểu 5 ký tự'),
  description: z.string().trim().min(10, 'Nhập mô tả chi tiết tối thiểu 10 ký tự'),
  branchIds: z.array(z.string()).min(1, 'Chọn ít nhất 1 chi nhánh áp dụng'),
});

type ServiceFormValues = z.infer<typeof serviceFormSchema>;
type QuickServiceFilter = 'all' | 'spa_grooming' | 'vet_vaccine' | 'has_reminder';

export default function ServicesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const initialCat = searchParams.get('category') as ServiceCategory | null;
  const [quickFilter, setQuickFilter] = useState<QuickServiceFilter>('all');
  const [search, setSearch] = useState(() => searchParams.get('q') ?? '');
  const [categoryFilter, setCategoryFilter] = useState<ServiceCategory | 'ALL'>(
    initialCat && initialCat in SERVICE_CATEGORY_LABELS ? initialCat : 'ALL'
  );
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingService, setEditingService] = useState<PetService | null>(null);
  const [deletingService, setDeletingService] = useState<PetService | null>(null);
  const [isImageUploading, setIsImageUploading] = useState(false);

  useEffect(() => {
    const q = searchParams.get('q');
    if (q !== null) setSearch(q);
    const cat = searchParams.get('category') as ServiceCategory | null;
    if (cat && cat in SERVICE_CATEGORY_LABELS) {
      setCategoryFilter(cat);
    }
  }, [searchParams]);

  const servicesQuery = useQuery({
    queryKey: ['admin-services'],
    queryFn: () => catalogService.getServices(),
  });

  const branchesQuery = useQuery({
    queryKey: ['branches'],
    queryFn: () => branchService.getBranches(),
    staleTime: 60_000,
  });

  const services = servicesQuery.data ?? [];
  const branches = branchesQuery.data ?? [];

  const counts = useMemo(
    () => ({
      all: services.length,
      spa_grooming: services.filter(
        (srv) => srv.category === 'SPA' || srv.category === 'GROOMING'
      ).length,
      vet_vaccine: services.filter(
        (srv) => srv.category === 'VET_CHECKUP' || srv.category === 'VACCINATION'
      ).length,
      has_reminder: services.filter((srv) => Boolean(srv.reminderCycleDays)).length,
    }),
    [services]
  );

  const filteredServices = useMemo(() => {
    return services.filter((srv) => {
      if (
        quickFilter === 'spa_grooming' &&
        srv.category !== 'SPA' &&
        srv.category !== 'GROOMING'
      ) {
        return false;
      }
      if (
        quickFilter === 'vet_vaccine' &&
        srv.category !== 'VET_CHECKUP' &&
        srv.category !== 'VACCINATION'
      ) {
        return false;
      }
      if (quickFilter === 'has_reminder' && !srv.reminderCycleDays) return false;
      if (categoryFilter !== 'ALL' && srv.category !== categoryFilter) return false;
      if (search.trim()) {
        return matchesVietnameseQuery(`${srv.name} ${srv.shortDescription}`, search);
      }
      return true;
    });
  }, [services, quickFilter, categoryFilter, search]);

  const invalidateServices = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-services'] });
    void queryClient.invalidateQueries({ queryKey: ['services'] });
    void queryClient.invalidateQueries({ queryKey: ['branches'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-analytics'] });
  };

  const saveMutation = useMutation({
    mutationFn: ({ id, payload }: { id?: string; payload: ServiceUpsertPayload }) =>
      id ? adminService.updateService(id, payload) : adminService.createService(payload),
    onSuccess: (_, vars) => {
      toast.success(vars.id ? 'Đã cập nhật dịch vụ.' : 'Đã thêm dịch vụ mới.');
      setDialogOpen(false);
      setEditingService(null);
      invalidateServices();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Không thể lưu dịch vụ.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminService.deleteService(id),
    onSuccess: () => {
      toast.success('Đã xóa dịch vụ.');
      setDeletingService(null);
      invalidateServices();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Không thể xóa dịch vụ.'),
  });

  const form = useForm<ServiceFormValues>({
    resolver: zodResolver(serviceFormSchema),
    defaultValues: {
      name: '',
      category: 'SPA',
      petType: 'ALL',
      durationMinutes: 60,
      price: 250000,
      originalPrice: undefined,
      reminderCycleDays: 30,
      imageUrl: '/images/srv-grooming-korean.webp',
      imageObjectKey: null,
      shortDescription: '',
      description: '',
      branchIds: [],
    },
  });

  const openCreateDialog = () => {
    setEditingService(null);
    form.reset({
      name: '',
      category: 'SPA',
      petType: 'ALL',
      durationMinutes: 60,
      price: 250000,
      originalPrice: undefined,
      reminderCycleDays: 30,
      imageUrl: '/images/srv-grooming-korean.webp',
      imageObjectKey: null,
      shortDescription: '',
      description: '',
      branchIds: branches.map((b) => b.id),
    });
    setDialogOpen(true);
  };

  const openEditDialog = (srv: PetService) => {
    setEditingService(srv);
    const assignedBranchIds = branches
      .filter((b) => b.servicesAvailable.includes(srv.id))
      .map((b) => b.id);

    form.reset({
      name: srv.name,
      category: srv.category,
      petType: srv.petType,
      durationMinutes: srv.durationMinutes,
      price: srv.price,
      originalPrice: srv.originalPrice,
      reminderCycleDays: srv.reminderCycleDays ?? undefined,
      imageUrl: srv.imageUrl,
      imageObjectKey: srv.imageObjectKey ?? null,
      shortDescription: srv.shortDescription,
      description: srv.description,
      branchIds: assignedBranchIds.length > 0 ? assignedBranchIds : branches.map((b) => b.id),
    });
    setDialogOpen(true);
  };

  const columns: DashboardColumnDef<PetService>[] = [
    {
      accessorKey: 'name',
      header: 'Dịch vụ',
      meta: { className: 'w-[33%]' },
      cell: ({ row }) => {
        const s = row.original;
        return (
          <div className="flex items-center gap-3 min-w-[240px]">
            <img
              src={resolveImageUrl(s.imageObjectKey || s.imageUrl)}
              alt=""
              aria-hidden="true"
              className="h-10 w-10 shrink-0 rounded-lg border border-surface-border object-cover bg-surface-subtle"
            />
            <div className="min-w-0">
              <p className="font-medium leading-snug text-ink">{s.name}</p>
              <p className="text-xs text-ink-muted">{SERVICE_CATEGORY_LABELS[s.category]}</p>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: 'durationMinutes',
      header: 'Thời lượng',
      meta: { align: 'center', className: 'w-[14%]' },
      cell: ({ row }) => (
        <span className="inline-flex items-center justify-center gap-1 text-xs text-ink-body tabular-nums whitespace-nowrap">
          <Clock className="h-3.5 w-3.5 text-ink-subtle" aria-hidden="true" />
          {row.original.durationMinutes} phút
        </span>
      ),
    },
    {
      accessorKey: 'reminderCycleDays',
      header: 'Chu kỳ nhắc',
      meta: { align: 'center', className: 'w-[16%]' },
      cell: ({ row }) =>
        row.original.reminderCycleDays ? (
          <span className="inline-flex items-center justify-center gap-1 text-xs font-medium text-primary tabular-nums whitespace-nowrap">
            <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
            Mỗi {row.original.reminderCycleDays} ngày
          </span>
        ) : (
          <span className="text-xs text-ink-subtle whitespace-nowrap">Không đặt lịch</span>
        ),
    },
    {
      id: 'branches',
      header: 'Chi nhánh',
      enableSorting: false,
      meta: { align: 'center', className: 'w-[14%]' },
      cell: ({ row }) => {
        const count = branches.filter((b) =>
          b.servicesAvailable.includes(row.original.id)
        ).length;
        return (
          <span
            className={
              count > 0
                ? 'inline-flex items-center justify-center gap-1.5 text-xs font-medium text-ink-body tabular-nums whitespace-nowrap'
                : 'inline-flex items-center justify-center gap-1.5 text-xs font-medium text-amber-700 tabular-nums whitespace-nowrap'
            }
          >
            <MapPin className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            {count} chi nhánh
          </span>
        );
      },
    },
    {
      accessorKey: 'price',
      header: 'Đơn giá',
      meta: { align: 'right', className: 'w-[13%]' },
      cell: ({ row }) => (
        <div className="text-right tabular-nums whitespace-nowrap">
          <p className="font-semibold text-ink">{formatCurrency(row.original.price)}</p>
          {row.original.originalPrice && row.original.originalPrice > row.original.price && (
            <p className="text-xs text-ink-subtle line-through">
              {formatCurrency(row.original.originalPrice)}
            </p>
          )}
        </div>
      ),
    },
    {
      id: 'actions',
      header: 'Thao tác',
      enableSorting: false,
      meta: { align: 'center', className: 'w-[10%]' },
      cell: ({ row }) => (
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => openEditDialog(row.original)}
            aria-label={`Chỉnh sửa ${row.original.name}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-surface-border bg-white text-ink-body hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer"
          >
            <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setDeletingService(row.original)}
            aria-label={`Xóa ${row.original.name}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-surface-border bg-white text-red-700 hover:border-red-300 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ),
    },
  ];

  const quickFilterItems: QuickFilterCardItem<QuickServiceFilter>[] = [
    { key: 'all', label: 'Tất cả dịch vụ', count: counts.all, icon: Sparkles },
    {
      key: 'spa_grooming',
      label: 'Spa & Cắt tỉa',
      count: counts.spa_grooming,
      icon: Scissors,
      iconClassName: 'text-indigo-600',
    },
    {
      key: 'vet_vaccine',
      label: 'Thú y & Tiêm phòng',
      count: counts.vet_vaccine,
      icon: Stethoscope,
      iconClassName: 'text-emerald-700',
    },
    {
      key: 'has_reminder',
      label: 'Nhắc lịch định kỳ',
      count: counts.has_reminder,
      icon: BellRing,
      iconClassName: 'text-sky-600',
    },
  ];

  return (
    <div className="space-y-5">
      <QuickFilterCards
        items={quickFilterItems}
        activeKey={quickFilter}
        onSelect={setQuickFilter}
        ariaLabel="Lọc nhanh nhóm dịch vụ"
      />

      <div className="flex flex-col gap-3 rounded-xl border border-surface-border bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên dịch vụ..."
              aria-label="Tìm kiếm dịch vụ"
              className="h-9 w-full rounded-lg border border-surface-border bg-white pl-9 pr-3 text-sm text-ink placeholder:text-ink-subtle focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div className="w-full sm:w-56">
            <Select
              value={categoryFilter}
              onValueChange={(v) => {
                const nextCat = v as ServiceCategory | 'ALL';
                setCategoryFilter(nextCat);
                const next = new URLSearchParams(searchParams);
                if (nextCat === 'ALL') next.delete('category');
                else next.set('category', nextCat);
                setSearchParams(next, { replace: true });
              }}
            >
              <SelectTrigger aria-label="Lọc nhóm dịch vụ">
                <SelectValue placeholder="Tất cả nhóm dịch vụ" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Tất cả nhóm dịch vụ</SelectItem>
                {(Object.keys(SERVICE_CATEGORY_LABELS) as ServiceCategory[]).map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {SERVICE_CATEGORY_LABELS[cat]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <Button
          variant="cta"
          size="sm"
          onClick={openCreateDialog}
          className="h-9 min-h-9 rounded-lg px-4 text-xs"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Thêm dịch vụ
        </Button>
      </div>

      {servicesQuery.isError ? (
        <ErrorState
          title="Không thể tải danh mục dịch vụ"
          message={
            servicesQuery.error instanceof Error
              ? servicesQuery.error.message
              : 'Lỗi kết nối máy chủ.'
          }
          onRetry={() => void servicesQuery.refetch()}
        />
      ) : servicesQuery.isLoading ? (
        <TableSkeleton rows={6} />
      ) : (
        <DataTable
          data={filteredServices}
          columns={columns}
          caption="Danh sách dịch vụ Spa và Thú y"
          tableClassName="min-w-[960px]"
          getRowId={(s) => s.id}
          emptyState={
            <EmptyState
              title="Chưa có dịch vụ phù hợp"
              description="Thử xóa bộ lọc tìm kiếm hoặc thêm dịch vụ mới."
            />
          }
        />
      )}

      {/* Upsert Service Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingService ? `Chỉnh sửa: ${editingService.name}` : 'Thêm dịch vụ mới'}
            </DialogTitle>
            <DialogDescription>
              Thiết lập thời lượng, chu kỳ nhắc lịch tự động và chi nhánh áp dụng.
            </DialogDescription>
          </DialogHeader>

          <form
            id="service-upsert-form"
            onSubmit={form.handleSubmit((values) => {
              const payload: ServiceUpsertPayload = {
                name: values.name.trim(),
                category: values.category,
                petType: values.petType as PetType,
                durationMinutes: values.durationMinutes,
                price: values.price,
                originalPrice: values.originalPrice,
                reminderCycleDays: values.reminderCycleDays ?? null,
                imageUrl: values.imageUrl,
                imageObjectKey: values.imageObjectKey ?? null,
                shortDescription: values.shortDescription.trim(),
                description: values.description.trim(),
                branchIds: values.branchIds,
              };
              saveMutation.mutate({ id: editingService?.id, payload });
            })}
            className="flex-1 overflow-y-auto px-6 py-5 space-y-4"
          >
            <div className="space-y-1">
              <label htmlFor="srv-name" className="text-xs font-semibold text-ink-body">
                Tên dịch vụ *
              </label>
              <input
                id="srv-name"
                {...form.register('name')}
                className="h-9 w-full rounded-lg border border-surface-border px-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              {form.formState.errors.name && (
                <p className="text-xs text-red-600">{form.formState.errors.name.message}</p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <span className="text-xs font-semibold text-ink-body">Nhóm dịch vụ</span>
                <Controller
                  control={form.control}
                  name="category"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger aria-label="Chọn nhóm dịch vụ">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(Object.keys(SERVICE_CATEGORY_LABELS) as ServiceCategory[]).map((cat) => (
                          <SelectItem key={cat} value={cat}>
                            {SERVICE_CATEGORY_LABELS[cat]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

              <div className="space-y-1">
                <span className="text-xs font-semibold text-ink-body">Loài thú cưng</span>
                <Controller
                  control={form.control}
                  name="petType"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger aria-label="Chọn đối tượng thú cưng">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="DOG">Chó</SelectItem>
                        <SelectItem value="CAT">Mèo</SelectItem>
                        <SelectItem value="ALL">Chó &amp; Mèo</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-4">
              <div className="space-y-1">
                <label htmlFor="srv-duration" className="text-xs font-semibold text-ink-body">
                  Thời lượng (phút)
                </label>
                <input
                  id="srv-duration"
                  type="number"
                  {...form.register('durationMinutes')}
                  className="h-9 w-full rounded-lg border border-surface-border px-3 text-sm tabular-nums focus:border-primary focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="srv-price" className="text-xs font-semibold text-ink-body">
                  Đơn giá (đ) *
                </label>
                <input
                  id="srv-price"
                  type="number"
                  {...form.register('price')}
                  className="h-9 w-full rounded-lg border border-surface-border px-3 text-sm tabular-nums focus:border-primary focus:outline-none"
                />
                {form.formState.errors.price && (
                  <p className="text-xs text-red-600">{form.formState.errors.price.message}</p>
                )}
              </div>

              <div className="space-y-1">
                <label htmlFor="srv-orig" className="text-xs font-semibold text-ink-body">
                  Giá niêm yết cũ
                </label>
                <input
                  id="srv-orig"
                  type="number"
                  {...form.register('originalPrice')}
                  placeholder="Tùy chọn"
                  className="h-9 w-full rounded-lg border border-surface-border px-3 text-sm tabular-nums focus:border-primary focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="srv-cycle" className="text-xs font-semibold text-ink-body">
                  Chu kỳ nhắc (ngày)
                </label>
                <input
                  id="srv-cycle"
                  type="number"
                  {...form.register('reminderCycleDays')}
                  placeholder="VD: 30"
                  className="h-9 w-full rounded-lg border border-surface-border px-3 text-sm tabular-nums focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-surface-border bg-surface-subtle/40 p-3.5">
              <span className="text-xs font-semibold text-ink-body">Chi nhánh áp dụng *</span>
              <Controller
                control={form.control}
                name="branchIds"
                render={({ field }) => (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {branches.map((br) => {
                      const checked = field.value.includes(br.id);
                      return (
                        <label
                          key={br.id}
                          className="flex items-center gap-2 rounded-lg border border-surface-border bg-white px-3 py-2 text-xs font-medium text-ink cursor-pointer"
                        >
                          <Checkbox
                            checked={checked}
                            onCheckedChange={(nextChecked) => {
                              if (nextChecked) {
                                field.onChange([...field.value, br.id]);
                              } else {
                                field.onChange(field.value.filter((id) => id !== br.id));
                              }
                            }}
                          />
                          <span className="truncate">{br.name}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              />
              {form.formState.errors.branchIds && (
                <p className="text-xs text-red-600">{form.formState.errors.branchIds.message}</p>
              )}
            </div>

            <R2ImageUploader
              folder="services"
              value={form.watch('imageUrl')}
              imageObjectKey={form.watch('imageObjectKey')}
              presets={SERVICE_IMAGE_PRESETS}
              onUploadingChange={setIsImageUploading}
              error={form.formState.errors.imageUrl?.message}
              onChange={({ imageUrl, imageObjectKey }) => {
                form.setValue('imageUrl', imageUrl, { shouldValidate: true });
                form.setValue('imageObjectKey', imageObjectKey);
              }}
            />

            <div className="space-y-1">
              <label htmlFor="srv-short" className="text-xs font-semibold text-ink-body">
                Mô tả ngắn *
              </label>
              <input
                id="srv-short"
                {...form.register('shortDescription')}
                className="h-9 w-full rounded-lg border border-surface-border px-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              {form.formState.errors.shortDescription && (
                <p className="text-xs text-red-600">
                  {form.formState.errors.shortDescription.message}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label htmlFor="srv-desc" className="text-xs font-semibold text-ink-body">
                Mô tả chi tiết *
              </label>
              <textarea
                id="srv-desc"
                rows={3}
                {...form.register('description')}
                className="w-full rounded-lg border border-surface-border px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              {form.formState.errors.description && (
                <p className="text-xs text-red-600">{form.formState.errors.description.message}</p>
              )}
            </div>
          </form>

          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setDialogOpen(false)}
              className="rounded-lg"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              form="service-upsert-form"
              variant="cta"
              size="sm"
              isLoading={saveMutation.isPending || isImageUploading}
              className="rounded-lg"
            >
              {editingService ? 'Lưu thay đổi' : 'Tạo dịch vụ'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deletingService)}
        onOpenChange={(open) => {
          if (!open) setDeletingService(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xác nhận xóa dịch vụ</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn chắc chắn muốn xóa &ldquo;{deletingService?.name}&rdquo;? Dịch vụ sẽ được gỡ khỏi
              danh sách đặt lịch của tất cả chi nhánh.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy bỏ</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteMutation.isPending}
              onClick={() => deletingService && deleteMutation.mutate(deletingService.id)}
            >
              Xóa dịch vụ
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
