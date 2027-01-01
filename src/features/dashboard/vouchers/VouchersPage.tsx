'use client';

import { useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import {
  Calendar,
  CheckCircle2,
  Edit2,
  Plus,
  Repeat,
  Search,
  TicketPercent,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@common/components';
import type { VoucherRule, VoucherUpsertPayload } from '@common/types';
import { formatCurrency, formatDateVi, matchesVietnameseQuery } from '@common/utils';
import { adminService } from '@services/admin.service';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  DataTable,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  ErrorState,
  KpiStripSkeleton,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  TableSkeleton,
  type DashboardColumnDef,
} from '../components/ui';

const optionalPositiveInt = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? undefined : Number(v)),
  z.number().int('Phải là số nguyên').positive('Phải lớn hơn 0').optional()
);

const voucherFormSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(3, 'Mã voucher tối thiểu 3 ký tự')
      .max(24, 'Mã voucher tối đa 24 ký tự'),
    description: z.string().trim().min(4, 'Nhập mô tả ưu đãi tối thiểu 4 ký tự'),
    discountType: z.enum(['PERCENT', 'FLAT']),
    discountValue: z.coerce.number().positive('Giá trị giảm phải lớn hơn 0'),
    maxDiscount: optionalPositiveInt,
    minSubtotal: z.coerce.number().min(0, 'Đơn tối thiểu không được âm'),
    usageLimit: optionalPositiveInt,
    perCustomer: optionalPositiveInt,
    newCustomerOnly: z.boolean(),
    stackable: z.boolean(),
    expiresAt: z.string().optional(),
    active: z.boolean(),
  })
  .superRefine((val, ctx) => {
    if (val.discountType === 'PERCENT' && val.discountValue > 90) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Giảm phần trăm tối đa 90%',
        path: ['discountValue'],
      });
    }
  });

type VoucherFormValues = z.infer<typeof voucherFormSchema>;
type VoucherDiscountFilter = 'ALL' | 'PERCENT' | 'FLAT';

export default function VouchersPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [discountFilter, setDiscountFilter] = useState<VoucherDiscountFilter>('ALL');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingVoucher, setEditingVoucher] = useState<VoucherRule | null>(null);
  const [deletingVoucher, setDeletingVoucher] = useState<VoucherRule | null>(null);

  const vouchersQuery = useQuery({
    queryKey: ['admin-vouchers'],
    queryFn: () => adminService.getVouchers(),
  });

  const vouchers = vouchersQuery.data ?? [];

  const summary = useMemo(() => {
    const activeCount = vouchers.filter((v) => v.active).length;
    const totalUsed = vouchers.reduce((sum, v) => sum + v.usageCount, 0);
    return { total: vouchers.length, activeCount, totalUsed };
  }, [vouchers]);

  const filteredVouchers = useMemo(() => {
    return vouchers.filter((v) => {
      const isPercent = typeof v.discountPercent === 'number' && v.discountPercent > 0;
      if (discountFilter === 'PERCENT' && !isPercent) return false;
      if (discountFilter === 'FLAT' && isPercent) return false;
      if (search.trim()) {
        return matchesVietnameseQuery(`${v.code} ${v.description}`, search);
      }
      return true;
    });
  }, [vouchers, discountFilter, search]);

  const hasActiveFilter = Boolean(search.trim()) || discountFilter !== 'ALL';

  const invalidateVouchers = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-vouchers'] });
    void queryClient.invalidateQueries({ queryKey: ['available-vouchers'] });
  };

  const toggleMutation = useMutation({
    mutationFn: (code: string) => adminService.toggleVoucherActive(code),
    onSuccess: (updated) => {
      toast.success(
        updated.active
          ? `Đã kích hoạt mã ${updated.code}.`
          : `Đã tạm ngưng mã ${updated.code}.`
      );
      invalidateVouchers();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Không thể đổi trạng thái.'),
  });

  const saveMutation = useMutation({
    mutationFn: ({ payload, originalCode }: { payload: VoucherUpsertPayload; originalCode?: string }) =>
      adminService.upsertVoucher(payload, originalCode),
    onSuccess: (_, vars) => {
      toast.success(vars.originalCode ? 'Đã cập nhật voucher.' : 'Đã tạo mã giảm giá mới.');
      setDialogOpen(false);
      setEditingVoucher(null);
      invalidateVouchers();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Không thể lưu mã giảm giá.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (code: string) => adminService.deleteVoucher(code),
    onSuccess: () => {
      toast.success('Đã xóa mã giảm giá.');
      setDeletingVoucher(null);
      invalidateVouchers();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Không thể xóa voucher.'),
  });

  const form = useForm<VoucherFormValues>({
    resolver: zodResolver(voucherFormSchema),
    defaultValues: {
      code: '',
      description: '',
      discountType: 'PERCENT',
      discountValue: 15,
      maxDiscount: 100000,
      minSubtotal: 200000,
      usageLimit: 500,
      perCustomer: undefined,
      newCustomerOnly: false,
      stackable: true,
      expiresAt: '',
      active: true,
    },
  });

  const openCreateDialog = () => {
    setEditingVoucher(null);
    form.reset({
      code: '',
      description: '',
      discountType: 'PERCENT',
      discountValue: 15,
      maxDiscount: 100000,
      minSubtotal: 200000,
      usageLimit: 500,
      perCustomer: undefined,
      newCustomerOnly: false,
      stackable: true,
      expiresAt: '',
      active: true,
    });
    setDialogOpen(true);
  };

  const openEditDialog = (v: VoucherRule) => {
    setEditingVoucher(v);
    const isPercent = typeof v.discountPercent === 'number' && v.discountPercent > 0;
    const dateInputValue = v.expiresAt ? v.expiresAt.slice(0, 10) : '';
    form.reset({
      code: v.code,
      description: v.description,
      discountType: isPercent ? 'PERCENT' : 'FLAT',
      discountValue: isPercent ? (v.discountPercent ?? 10) : (v.flatDiscount ?? 30000),
      maxDiscount: v.maxDiscount,
      minSubtotal: v.minSubtotal,
      usageLimit: v.usageLimit ?? undefined,
      perCustomer: v.perCustomer ?? undefined,
      newCustomerOnly: v.newCustomerOnly ?? false,
      stackable: v.stackable ?? true,
      expiresAt: dateInputValue,
      active: v.active,
    });
    setDialogOpen(true);
  };

  const columns: DashboardColumnDef<VoucherRule>[] = [
    {
      accessorKey: 'code',
      header: 'Mã giảm giá',
      cell: ({ row }) => (
        <div className="space-y-0.5">
          <span className="inline-flex items-center gap-1.5 font-mono text-sm font-bold text-ink">
            <TicketPercent className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            {row.original.code}
          </span>
          <p className="text-xs leading-snug text-ink-muted">{row.original.description}</p>
        </div>
      ),
    },
    {
      id: 'benefit',
      header: 'Mức ưu đãi',
      enableSorting: false,
      cell: ({ row }) => {
        const v = row.original;
        if (v.discountPercent) {
          return (
            <div className="text-sm font-medium text-ink">
              <span>Giảm {v.discountPercent}%</span>
              {v.maxDiscount ? (
                <p className="text-xs text-ink-muted">Tối đa {formatCurrency(v.maxDiscount)}</p>
              ) : null}
            </div>
          );
        }
        return (
          <span className="text-sm font-medium text-ink tabular-nums">
            Giảm {formatCurrency(v.flatDiscount ?? 0)}
          </span>
        );
      },
    },
    {
      accessorKey: 'minSubtotal',
      header: 'Đơn tối thiểu',
      meta: { align: 'right', className: 'w-[140px]' },
      cell: ({ row }) => (
        <span className="text-sm text-ink-body tabular-nums whitespace-nowrap">
          {formatCurrency(row.original.minSubtotal)}
        </span>
      ),
    },
    {
      accessorKey: 'usageCount',
      header: 'Lượt sử dụng',
      meta: { align: 'right', className: 'w-[140px]' },
      cell: ({ row }) => {
        const v = row.original;
        return (
          <span className="text-sm font-medium text-ink tabular-nums whitespace-nowrap">
            {v.usageCount.toLocaleString('vi-VN')} /{' '}
            {v.usageLimit ? v.usageLimit.toLocaleString('vi-VN') : 'Không giới hạn'}
            <span className="block text-xs font-normal text-ink-muted">
              {v.newCustomerOnly ? 'Đơn đầu tiên' : v.perCustomer ? v.perCustomer + ' lượt/khách' : ''}
            </span>
            {v.stackable === false && <span className="block text-xs text-amber-700">Không cộng dồn</span>}
          </span>
        );
      },
    },
    {
      accessorKey: 'expiresAt',
      header: 'Hết hạn',
      meta: { align: 'center', className: 'w-[130px]' },
      cell: ({ row }) =>
        row.original.expiresAt ? (
          <span className="inline-flex items-center justify-center gap-1.5 text-xs text-ink-body tabular-nums whitespace-nowrap">
            <Calendar className="h-3.5 w-3.5 text-ink-subtle" aria-hidden="true" />
            {formatDateVi(row.original.expiresAt)}
          </span>
        ) : (
          <span className="text-xs text-ink-muted whitespace-nowrap">Không thời hạn</span>
        ),
    },
    {
      accessorKey: 'active',
      header: 'Trạng thái',
      meta: { align: 'center', className: 'w-[100px]' },
      cell: ({ row }) => (
        <div className="inline-flex items-center justify-center">
          <Switch
            checked={row.original.active}
            disabled={toggleMutation.isPending}
            onCheckedChange={() => toggleMutation.mutate(row.original.code)}
            aria-label={`${row.original.active ? 'Tắt' : 'Bật'} mã ${row.original.code}`}
            title={row.original.active ? 'Đang chạy — bấm để tắt' : 'Tạm ngưng — bấm để bật'}
          />
        </div>
      ),
    },
    {
      id: 'actions',
      header: 'Thao tác',
      enableSorting: false,
      meta: { align: 'right', className: 'w-[104px]' },
      cell: ({ row }) => (
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => openEditDialog(row.original)}
            aria-label={`Sửa voucher ${row.original.code}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-surface-border bg-white text-ink-body hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer"
          >
            <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setDeletingVoucher(row.original)}
            aria-label={`Xóa voucher ${row.original.code}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-surface-border bg-white text-red-700 hover:border-red-300 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ),
    },
  ];

  const discountTypeWatched = form.watch('discountType');

  return (
    <div className="space-y-5">
      {vouchersQuery.isLoading ? (
        <KpiStripSkeleton count={3} />
      ) : (
        <section
          aria-label="Thống kê mã giảm giá"
          className="grid divide-y divide-surface-border rounded-xl border border-surface-border bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0"
        >
          <div className="p-4 sm:p-5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-ink-muted">Tổng số mã</p>
              <TicketPercent className="h-4 w-4 text-indigo-700" aria-hidden="true" />
            </div>
            <p className="font-serif text-2xl font-bold text-ink tabular-nums">
              {summary.total}
            </p>
          </div>
          <div className="p-4 sm:p-5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-ink-muted">Đang kích hoạt</p>
              <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            </div>
            <p className="font-serif text-2xl font-bold text-ink tabular-nums">
              {summary.activeCount}
            </p>
          </div>
          <div className="p-4 sm:p-5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-ink-muted">Tổng lượt đã quy đổi</p>
              <Repeat className="h-4 w-4 text-sky-700" aria-hidden="true" />
            </div>
            <p className="font-serif text-2xl font-bold text-ink tabular-nums">
              {summary.totalUsed.toLocaleString('vi-VN')}
            </p>
          </div>
        </section>
      )}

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
              placeholder="Tìm mã voucher, mô tả ưu đãi..."
              aria-label="Tìm kiếm mã giảm giá"
              className="h-9 w-full rounded-lg border border-surface-border bg-white pl-9 pr-3 text-sm text-ink placeholder:text-ink-subtle focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div className="w-full sm:w-56">
            <Select
              value={discountFilter}
              onValueChange={(v) => setDiscountFilter(v as VoucherDiscountFilter)}
            >
              <SelectTrigger aria-label="Lọc theo hình thức giảm giá">
                <SelectValue placeholder="Tất cả loại giảm" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Tất cả loại giảm</SelectItem>
                <SelectItem value="PERCENT">Giảm theo phần trăm (%)</SelectItem>
                <SelectItem value="FLAT">Giảm theo số tiền (₫)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <Button
          variant="cta"
          size="sm"
          onClick={openCreateDialog}
          className="h-9 min-h-9 shrink-0 rounded-lg px-4 text-xs"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Tạo mã giảm giá
        </Button>
      </div>

      {vouchersQuery.isError ? (
        <ErrorState
          title="Không thể tải danh sách voucher"
          message={
            vouchersQuery.error instanceof Error
              ? vouchersQuery.error.message
              : 'Lỗi kết nối máy chủ.'
          }
          onRetry={() => void vouchersQuery.refetch()}
        />
      ) : vouchersQuery.isLoading ? (
        <TableSkeleton rows={5} />
      ) : (
        <DataTable
          data={filteredVouchers}
          columns={columns}
          caption="Danh sách mã giảm giá PetCare"
          getRowId={(v) => v.code}
          emptyState={
            <EmptyState
              title={hasActiveFilter ? 'Không tìm thấy mã giảm giá phù hợp' : 'Chưa có mã giảm giá nào'}
              description={
                hasActiveFilter
                  ? 'Thử thay đổi từ khóa tìm kiếm hoặc chọn loại giảm giá khác.'
                  : 'Nhấn Tạo mã giảm giá để phát hành ưu đãi đầu tiên.'
              }
            />
          }
        />
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingVoucher ? `Chỉnh sửa mã ${editingVoucher.code}` : 'Tạo mã giảm giá mới'}
            </DialogTitle>
            <DialogDescription>
              Thiết lập loại giảm, ngưỡng đơn hàng và giới hạn lượt sử dụng tối đa.
            </DialogDescription>
          </DialogHeader>

          <form
            id="voucher-upsert-form"
            onSubmit={form.handleSubmit((values) => {
              const payload: VoucherUpsertPayload = {
                code: values.code.trim().toUpperCase(),
                description: values.description.trim(),
                discountType: values.discountType,
                discountValue: values.discountValue,
                maxDiscount:
                  values.discountType === 'PERCENT' ? values.maxDiscount : undefined,
                minSubtotal: values.minSubtotal,
                usageLimit: values.usageLimit ?? null,
                expiresAt: values.expiresAt || undefined,
                newCustomerOnly: values.newCustomerOnly,
                perCustomer: values.newCustomerOnly ? 1 : values.perCustomer ?? null,
                stackable: values.stackable,
                active: values.active,
              };
              saveMutation.mutate({ payload, originalCode: editingVoucher?.code });
            })}
            className="flex-1 overflow-y-auto px-6 py-5 space-y-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="v-code" className="text-xs font-semibold text-ink-body">
                  Mã Voucher *
                </label>
                <input
                  id="v-code"
                  {...form.register('code')}
                  placeholder="VD: PETCARE15"
                  className="h-9 w-full rounded-lg border border-surface-border px-3 font-mono text-sm uppercase focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
                {form.formState.errors.code && (
                  <p className="text-xs text-red-600">{form.formState.errors.code.message}</p>
                )}
              </div>

              <div className="space-y-1">
                <span className="text-xs font-semibold text-ink-body">Hình thức giảm</span>
                <Controller
                  control={form.control}
                  name="discountType"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger aria-label="Chọn hình thức giảm giá">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="PERCENT">Theo phần trăm (%)</SelectItem>
                        <SelectItem value="FLAT">Trừ tiền trực tiếp (đ)</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="v-desc" className="text-xs font-semibold text-ink-body">
                Mô tả ưu đãi *
              </label>
              <input
                id="v-desc"
                {...form.register('description')}
                placeholder="VD: Giảm 15% cho đơn dịch vụ Spa từ 300k"
                className="h-9 w-full rounded-lg border border-surface-border px-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              {form.formState.errors.description && (
                <p className="text-xs text-red-600">{form.formState.errors.description.message}</p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1">
                <label htmlFor="v-val" className="text-xs font-semibold text-ink-body">
                  {discountTypeWatched === 'PERCENT' ? 'Mức giảm (%) *' : 'Số tiền giảm (đ) *'}
                </label>
                <input
                  id="v-val"
                  type="number"
                  {...form.register('discountValue')}
                  className="h-9 w-full rounded-lg border border-surface-border px-3 text-sm tabular-nums focus:border-primary focus:outline-none"
                />
                {form.formState.errors.discountValue && (
                  <p className="text-xs text-red-600">
                    {form.formState.errors.discountValue.message}
                  </p>
                )}
              </div>

              {discountTypeWatched === 'PERCENT' && (
                <div className="space-y-1">
                  <label htmlFor="v-max" className="text-xs font-semibold text-ink-body">
                    Giảm tối đa (đ)
                  </label>
                  <input
                    id="v-max"
                    type="number"
                    {...form.register('maxDiscount')}
                    placeholder="VD: 100000"
                    className="h-9 w-full rounded-lg border border-surface-border px-3 text-sm tabular-nums focus:border-primary focus:outline-none"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label htmlFor="v-min" className="text-xs font-semibold text-ink-body">
                  Đơn tối thiểu (đ)
                </label>
                <input
                  id="v-min"
                  type="number"
                  {...form.register('minSubtotal')}
                  className="h-9 w-full rounded-lg border border-surface-border px-3 text-sm tabular-nums focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="v-limit" className="text-xs font-semibold text-ink-body">
                  Giới hạn tổng lượt dùng (bỏ trống = không giới hạn)
                </label>
                <input
                  id="v-limit"
                  type="number"
                  {...form.register('usageLimit')}
                  placeholder="Không giới hạn"
                  className="h-9 w-full rounded-lg border border-surface-border px-3 text-sm tabular-nums focus:border-primary focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="v-exp" className="text-xs font-semibold text-ink-body">
                  Ngày hết hạn (tùy chọn)
                </label>
                <input
                  id="v-exp"
                  type="date"
                  {...form.register('expiresAt')}
                  className="h-9 w-full rounded-lg border border-surface-border px-3 text-sm focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <fieldset className="space-y-3 rounded-xl border border-surface-border p-4 text-sm">
              <legend className="px-1 font-semibold">Điều kiện sử dụng</legend>
              <label className="flex items-center gap-2">
                <input type="checkbox" {...form.register('newCustomerOnly')} />
                Chỉ dành cho đơn đầu tiên
              </label>
              {form.watch('code')?.trim().toUpperCase() === 'NEWPET30K' && (
                <p className="text-xs text-ink-muted">NEWPET30K luôn giới hạn cho đơn đầu tiên.</p>
              )}
              {!form.watch('newCustomerOnly') && form.watch('code')?.trim().toUpperCase() !== 'NEWPET30K' && (
                <label className="block text-xs font-semibold">
                  Số lượt mỗi khách
                  <input type="number" min={1} {...form.register('perCustomer')} placeholder="Không giới hạn"
                    className="mt-1 h-9 w-full rounded-lg border border-surface-border px-3 text-sm font-normal" />
                </label>
              )}
              <label className="flex items-center gap-2">
                <input type="checkbox" {...form.register('stackable')} />
                Cho phép dùng chung với Flash Sale, combo và ưu đãi mua kèm
              </label>
            </fieldset>
            <div className="flex items-center gap-3 rounded-xl border border-surface-border bg-surface-subtle/50 p-3.5">
              <Controller
                control={form.control}
                name="active"
                render={({ field }) => (
                  <Switch
                    id="v-active"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                )}
              />
              <label htmlFor="v-active" className="text-sm font-medium text-ink cursor-pointer">
                Kích hoạt mã giảm giá ngay sau khi lưu
              </label>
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
              form="voucher-upsert-form"
              variant="cta"
              size="sm"
              isLoading={saveMutation.isPending}
              className="rounded-lg"
            >
              {editingVoucher ? 'Lưu cập nhật' : 'Phát hành mã'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deletingVoucher)}
        onOpenChange={(open) => {
          if (!open) setDeletingVoucher(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xác nhận xóa mã giảm giá</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn chắc chắn muốn xóa mã{' '}
              <strong className="font-mono">{deletingVoucher?.code}</strong>? Khách hàng sẽ không
              thể áp dụng mã này tại bước thanh toán.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy bỏ</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteMutation.isPending}
              onClick={() => deletingVoucher && deleteMutation.mutate(deletingVoucher.code)}
            >
              Xóa voucher
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
