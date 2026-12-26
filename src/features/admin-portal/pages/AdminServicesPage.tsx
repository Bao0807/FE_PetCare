import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Badge, Button, Card, Input, Modal, SeoHead, Skeleton } from '@common/components';
import type { PetService, PetType, ServiceCategory, ServiceUpsertPayload } from '@common/types';
import { formatCurrency, isR2ObjectKey, resolveImageUrl } from '@common/utils';
import { adminService } from '@services/admin.service';
import { branchService } from '@services/branch.service';
import { catalogService } from '@services/catalog.service';
import { R2ImageUploader } from '../components/R2ImageUploader';

const PRESET_SERVICE_IMAGES = [
  { label: 'Cắt tỉa kiểu Hàn Quốc', url: '/images/srv-grooming-korean.webp' },
  { label: 'Spa Tắm & Vệ sinh', url: '/images/banner-spa-hero.webp' },
  { label: 'Chăm sóc thú cưng nhỏ', url: '/images/srv-puppy-care.webp' },
  { label: 'Khám & Tiêm phòng', url: '/images/journal-editorial.webp' },
  { label: 'Combo Spa & Phụ kiện', url: '/images/banner-combo-hero.webp' },
];

const SERVICE_CATEGORIES: Array<{ value: ServiceCategory; label: string }> = [
  { value: 'SPA', label: 'Spa & Tắm' },
  { value: 'GROOMING', label: 'Cắt tỉa tạo kiểu' },
  { value: 'VET_CHECKUP', label: 'Khám thú y' },
  { value: 'VACCINATION', label: 'Tiêm phòng' },
  { value: 'HOTEL', label: 'Khách sạn thú cưng' },
];

const serviceSchema = z
  .object({
    name: z.string().trim().min(4, 'Tên dịch vụ tối thiểu 4 ký tự'),
    category: z.enum(['SPA', 'GROOMING', 'VET_CHECKUP', 'VACCINATION', 'HOTEL']),
    petType: z.enum(['DOG', 'CAT', 'ALL']),
    durationMinutes: z.coerce
      .number({ invalid_type_error: 'Thời lượng không hợp lệ' })
      .int('Thời lượng phải là số nguyên')
      .min(15, 'Thời lượng tối thiểu 15 phút'),
    price: z.coerce
      .number({ invalid_type_error: 'Giá dịch vụ không hợp lệ' })
      .int('Giá dịch vụ phải là số nguyên')
      .min(10000, 'Giá dịch vụ phải >= 10.000₫'),
    originalPrice: z.preprocess(
      (val) => (val === '' || val === null || val === undefined || Number(val) === 0 ? undefined : Number(val)),
      z
        .number({ invalid_type_error: 'Giá niêm yết gốc không hợp lệ' })
        .int('Giá niêm yết gốc phải là số nguyên')
        .min(10000, 'Giá niêm yết gốc phải >= 10.000₫')
        .optional()
    ),
    imageUrl: z.string().trim().min(1, 'Vui lòng nhập đường dẫn ảnh'),
    shortDescription: z.string().trim().min(6, 'Nhập mô tả ngắn'),
    description: z.string().trim().min(10, 'Nhập mô tả chi tiết'),
    reminderCycleDays: z.preprocess(
      (val) => (val === '' || val === null || val === undefined || Number(val) === 0 ? null : Number(val)),
      z
        .number({ invalid_type_error: 'Chu kỳ nhắc lịch không hợp lệ' })
        .int('Chu kỳ nhắc lịch phải là số nguyên')
        .min(1, 'Chu kỳ nhắc lịch tối thiểu 1 ngày')
        .max(730, 'Chu kỳ nhắc lịch tối đa 730 ngày')
        .nullable()
        .optional()
    ),
  })
  .superRefine((data, ctx) => {
    if (data.originalPrice !== undefined && data.originalPrice <= data.price) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['originalPrice'],
        message: 'Giá niêm yết gốc phải lớn hơn giá dịch vụ (hoặc để 0 / trống)',
      });
    }
  });

type ServiceFormValues = z.infer<typeof serviceSchema>;

export default function AdminServicesPage() {
  const queryClient = useQueryClient();
  const [categoryFilter, setCategoryFilter] = useState<ServiceCategory | 'ALL'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PetService | null>(null);
  const [selectedBranchIds, setSelectedBranchIds] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<PetService | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  const { data: services = [], isLoading } = useQuery({
    queryKey: ['services'],
    queryFn: () => catalogService.getServices(),
  });

  const { data: branches = [] } = useQuery({
    queryKey: ['branches'],
    queryFn: () => branchService.getBranches(),
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ServiceFormValues>({
    resolver: zodResolver(serviceSchema),
  });

  const currentImgUrl = watch('imageUrl');

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['services'] }),
      queryClient.invalidateQueries({ queryKey: ['service'] }),
      queryClient.invalidateQueries({ queryKey: ['home-services'] }),
      queryClient.invalidateQueries({ queryKey: ['branches'] }),
      queryClient.invalidateQueries({ queryKey: ['branch'] }),
    ]);
  };

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminService.deleteService(id),
    onSuccess: async () => {
      await invalidateAll();
      toast.success('Đã xóa dịch vụ khỏi danh mục.');
      setDeleteTarget(null);
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Không thể xóa dịch vụ.'),
  });

  const openCreateModal = () => {
    setEditing(null);
    setSelectedBranchIds(branches.map((b) => b.id));
    reset({
      name: '',
      category: 'SPA',
      petType: 'ALL',
      durationMinutes: 60,
      price: 250000,
      originalPrice: 300000,
      imageUrl: '/images/srv-grooming-korean.webp',
      shortDescription: '',
      description: '',
      reminderCycleDays: 30,
    });
    setModalOpen(true);
  };

  const openEditModal = (srv: PetService) => {
    setEditing(srv);
    setSelectedBranchIds(
      branches.filter((b) => b.servicesAvailable.includes(srv.id)).map((b) => b.id)
    );
    reset({
      name: srv.name,
      category: srv.category,
      petType: srv.petType,
      durationMinutes: srv.durationMinutes,
      price: srv.price,
      originalPrice: srv.originalPrice ?? 0,
      imageUrl: srv.imageObjectKey || srv.imageUrl,
      shortDescription: srv.shortDescription,
      description: srv.description,
      reminderCycleDays: srv.reminderCycleDays ?? null,
    });
    setModalOpen(true);
  };

  const toggleBranch = (branchId: string) => {
    setSelectedBranchIds((prev) =>
      prev.includes(branchId) ? prev.filter((id) => id !== branchId) : [...prev, branchId]
    );
  };

  const onSubmit = async (values: ServiceFormValues) => {
    if (selectedBranchIds.length === 0) {
      toast.error('Vui lòng chọn ít nhất 1 chi nhánh cung cấp dịch vụ này.');
      return;
    }
    try {
      const normalizedImage = values.imageUrl.trim();
      const payload: ServiceUpsertPayload = {
        ...values,
        imageUrl: normalizedImage,
        imageObjectKey: isR2ObjectKey(normalizedImage) ? normalizedImage : null,
        originalPrice: values.originalPrice && values.originalPrice > values.price ? values.originalPrice : undefined,
        reminderCycleDays: values.reminderCycleDays ? values.reminderCycleDays : 0,
        branchIds: selectedBranchIds,
      };
      if (editing) {
        await adminService.updateService(editing.id, payload);
        toast.success(`Đã cập nhật dịch vụ "${payload.name}"`);
      } else {
        await adminService.createService(payload);
        toast.success(`Đã thêm dịch vụ "${payload.name}" lên hệ thống đặt lịch`);
      }
      await invalidateAll();
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể lưu dịch vụ.');
    }
  };

  const filtered =
    categoryFilter === 'ALL'
      ? services
      : services.filter((s) => s.category === categoryFilter);

  return (
    <div className="space-y-5">
      <SeoHead title="Quản lý Dịch vụ & Chi nhánh — PetCare Admin" description="Quản lý dịch vụ Spa thú y." noIndex />

      <Card className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
          <button
            type="button"
            onClick={() => setCategoryFilter('ALL')}
            className={
              categoryFilter === 'ALL'
                ? 'inline-flex min-h-9 shrink-0 items-center justify-center rounded-full border border-primary bg-white px-4 py-1.5 font-heading text-xs sm:text-sm font-semibold text-primary ring-1 ring-primary shadow-sm transition-all duration-150 cursor-pointer active:scale-[0.98]'
                : 'inline-flex min-h-9 shrink-0 items-center justify-center rounded-full border border-surface-strong bg-white px-4 py-1.5 font-heading text-xs sm:text-sm font-semibold text-ink hover:border-primary hover:text-primary transition-all duration-150 cursor-pointer active:scale-[0.98]'
            }
          >
            Tất cả ({services.length})
          </button>
          {SERVICE_CATEGORIES.map((c) => (
            <button
              key={c.value}
              type="button"
              onClick={() => setCategoryFilter(c.value)}
              className={
                categoryFilter === c.value
                  ? 'inline-flex min-h-9 shrink-0 items-center justify-center rounded-full border border-primary bg-white px-4 py-1.5 font-heading text-xs sm:text-sm font-semibold text-primary ring-1 ring-primary shadow-sm transition-all duration-150 cursor-pointer active:scale-[0.98]'
                  : 'inline-flex min-h-9 shrink-0 items-center justify-center rounded-full border border-surface-strong bg-white px-4 py-1.5 font-heading text-xs sm:text-sm font-semibold text-ink hover:border-primary hover:text-primary transition-all duration-150 cursor-pointer active:scale-[0.98]'
              }
            >
              {c.label}
            </button>
          ))}
        </div>
        <Button variant="cta" onClick={openCreateModal} className="w-full sm:w-auto shrink-0">
          <Plus className="w-4 h-4" /> Thêm dịch vụ
        </Button>
      </Card>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-44" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((srv) => {
            const activeBranches = branches.filter((b) => b.servicesAvailable.includes(srv.id));
            return (
              <Card key={srv.id} className="flex flex-col justify-between gap-4">
                <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
                  <img
                    src={resolveImageUrl(srv.imageObjectKey || srv.imageUrl, '/images/srv-grooming-korean.webp')}
                    alt={srv.name}
                    width={96}
                    height={80}
                    className="h-36 w-full sm:h-20 sm:w-24 rounded-xl border border-surface-border object-cover bg-surface-subtle shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="neutral">
                        {SERVICE_CATEGORIES.find((c) => c.value === srv.category)?.label ?? srv.category}
                      </Badge>
                      <Badge variant="neutral" className="rounded-full text-ink">
                        <Clock className="w-3 h-3 text-ink-muted" /> {srv.durationMinutes} phút
                      </Badge>
                      <Badge variant="neutral">
                        {srv.petType === 'DOG' ? 'Cho Chó' : srv.petType === 'CAT' ? 'Cho Mèo' : 'Chó & Mèo'}
                      </Badge>
                    </div>
                    <h2 className="font-serif text-base sm:text-[17px] font-semibold leading-snug text-ink">{srv.name}</h2>
                    <div className="flex items-baseline gap-2">
                      <span className="font-heading text-base font-bold text-ink">
                        {formatCurrency(srv.price)}
                      </span>
                      {srv.originalPrice !== undefined && srv.originalPrice > srv.price && (
                        <span className="text-xs text-ink-muted line-through">
                          {formatCurrency(srv.originalPrice)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-3 border-t border-surface-border pt-3">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                    <MapPin className="w-3.5 h-3.5 text-ink shrink-0" />
                    {activeBranches.length > 0 ? (
                      activeBranches.map((br) => (
                        <span
                          key={br.id}
                          className="rounded-md border border-surface-border bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-ink"
                        >
                          {br.district}
                        </span>
                      ))
                    ) : (
                      <span className="text-amber-700 font-medium">Chưa gán chi nhánh</span>
                    )}
                  </div>
                  <div className="flex items-center justify-end gap-1.5">
                    <Button variant="secondary" size="sm" onClick={() => openEditModal(srv)}>
                      <Pencil className="w-3.5 h-3.5" /> Sửa
                    </Button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(srv)}
                      aria-label={`Xóa dịch vụ ${srv.name}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-surface-strong text-ink-muted hover:border-red-600 hover:text-red-600 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Upsert Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Chỉnh sửa dịch vụ' : 'Thêm dịch vụ mới'}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input label="Tên dịch vụ *" {...register('name')} error={errors.name?.message} />
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-ink">Nhóm dịch vụ</label>
              <select
                {...register('category')}
                className="h-11 w-full rounded-xl border border-surface-strong bg-white px-3 text-sm text-ink focus:border-ink focus:outline-none"
              >
                {SERVICE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-ink">Loài thú cưng</label>
              <select
                {...register('petType')}
                className="h-11 w-full rounded-xl border border-surface-strong bg-white px-3 text-sm text-ink focus:border-ink focus:outline-none"
              >
                {(['ALL', 'DOG', 'CAT'] as PetType[]).map((t) => (
                  <option key={t} value={t}>
                    {t === 'ALL' ? 'Chó & Mèo' : t === 'DOG' ? 'Cho Chó' : 'Cho Mèo'}
                  </option>
                ))}
              </select>
            </div>
            <Input
              label="Thời lượng (phút) *"
              type="number"
              {...register('durationMinutes')}
              error={errors.durationMinutes?.message}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Giá dịch vụ (VNĐ) *" type="number" {...register('price')} error={errors.price?.message} />
            <Input
              label="Giá niêm yết gốc (VNĐ)"
              type="number"
              {...register('originalPrice')}
              error={errors.originalPrice?.message}
            />
          </div>

          <R2ImageUploader
            folder="services"
            value={currentImgUrl ?? ''}
            onChange={(nextVal) => setValue('imageUrl', nextVal, { shouldValidate: true })}
            presets={PRESET_SERVICE_IMAGES}
            error={errors.imageUrl?.message}
            onUploadingChange={setIsUploadingImage}
          />

          <Input
            label="Chu kỳ nhắc lịch tự động (ngày)"
            type="number"
            helperText="VD: 30 (Spa), 180 (Khám), 365 (Vaccine). Để trống nếu không nhắc."
            {...register('reminderCycleDays')}
            error={errors.reminderCycleDays?.message}
          />
          <Input label="Mô tả ngắn *" {...register('shortDescription')} error={errors.shortDescription?.message} />
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-ink">Mô tả chi tiết *</label>
            <textarea
              rows={3}
              {...register('description')}
              className="w-full rounded-xl border border-surface-strong bg-white px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:outline-none"
            />
            {errors.description && <p className="text-xs font-medium text-red-600">{errors.description.message}</p>}
          </div>

          <div className="space-y-2">
            <div className="text-sm font-medium text-ink">Chi nhánh cung cấp dịch vụ này *</div>
            <div className="grid gap-2 sm:grid-cols-2">
              {branches.map((br) => {
                const checked = selectedBranchIds.includes(br.id);
                return (
                  <label
                    key={br.id}
                    className={`flex items-center gap-2.5 rounded-xl border p-3 text-xs cursor-pointer transition-colors ${
                      checked ? 'border-ink bg-surface-subtle font-semibold text-ink' : 'border-surface-border text-ink-body'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleBranch(br.id)}
                      className="h-4 w-4 accent-ink"
                    />
                    <span className="truncate">{br.name}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-surface-border pt-4">
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={isUploadingImage}>
              Hủy
            </Button>
            <Button type="submit" variant="cta" isLoading={isSubmitting} disabled={isUploadingImage}>
              {editing ? 'Lưu dịch vụ' : 'Tạo dịch vụ'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirm Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Xác nhận xóa dịch vụ"
        maxWidthClass="max-w-md"
      >
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-sm text-ink-body">
              Bạn có chắc muốn xóa dịch vụ <strong className="text-ink">{deleteTarget.name}</strong> khỏi hệ thống đặt lịch?
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
                Hủy
              </Button>
              <Button
                variant="danger"
                isLoading={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(deleteTarget.id)}
              >
                Xóa dịch vụ
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
