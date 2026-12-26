import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Tag, Trash2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Badge, Button, Card, Input, Modal, SeoHead, Skeleton } from '@common/components';
import type { VoucherRule, VoucherUpsertPayload } from '@common/types';
import { formatCurrency, formatDateVi } from '@common/utils';
import { adminService } from '@services/admin.service';

const voucherSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(3, 'Mã voucher tối thiểu 3 ký tự')
      .regex(/^[A-Za-z0-9_-]+$/, 'Chỉ dùng chữ cái, số, dấu - hoặc _'),
    description: z.string().trim().min(6, 'Vui lòng nhập mô tả điều kiện ngắn gọn'),
    minSubtotal: z.coerce
      .number({ invalid_type_error: 'Vui lòng nhập số hợp lệ' })
      .int('Đơn tối thiểu phải là số nguyên')
      .min(0, 'Đơn tối thiểu không được âm'),
    discountType: z.enum(['PERCENT', 'FLAT']),
    discountValue: z.coerce
      .number({ invalid_type_error: 'Vui lòng nhập số hợp lệ' })
      .int('Mức giảm phải là số nguyên')
      .min(1, 'Mức giảm phải > 0'),
    maxDiscount: z.preprocess(
      (val) => (val === '' || val === null || val === undefined ? undefined : Number(val)),
      z
        .number({ invalid_type_error: 'Giảm tối đa phải là số hợp lệ' })
        .int('Giảm tối đa phải là số nguyên')
        .min(1000, 'Giảm tối đa phải từ 1.000₫ trở lên (hoặc để trống)')
        .optional()
    ),
    active: z.boolean(),
    expiresAt: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.discountType === 'PERCENT' && data.discountValue > 80) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['discountValue'],
        message: 'Mức giảm theo phần trăm không được vượt quá 80%',
      });
    }
    if (data.discountType === 'FLAT' && data.discountValue < 1000) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['discountValue'],
        message: 'Số tiền giảm cố định tối thiểu 1.000₫',
      });
    }
  });

type VoucherFormValues = z.infer<typeof voucherSchema>;

export default function AdminVouchersPage() {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<VoucherRule | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<VoucherRule | null>(null);

  const { data: vouchers = [], isLoading } = useQuery({
    queryKey: ['admin-vouchers'],
    queryFn: () => adminService.getVouchers(),
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<VoucherFormValues>({
    resolver: zodResolver(voucherSchema),
    defaultValues: {
      discountType: 'FLAT',
      active: true,
    },
  });

  const discountType = watch('discountType');

  const invalidateVouchers = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin-vouchers'] }),
      queryClient.invalidateQueries({ queryKey: ['available-vouchers'] }),
    ]);
  };

  const toggleMutation = useMutation({
    mutationFn: (code: string) => adminService.toggleVoucherActive(code),
    onSuccess: async (updated) => {
      await invalidateVouchers();
      toast.success(
        updated.active
          ? `Đã bật mã ${updated.code} — khách hàng có thể áp dụng ngay tại Giỏ hàng.`
          : `Đã tạm dừng mã ${updated.code}.`
      );
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : 'Không thể đổi trạng thái mã giảm giá.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (code: string) => adminService.deleteVoucher(code),
    onSuccess: async () => {
      await invalidateVouchers();
      toast.success('Đã xóa mã giảm giá.');
      setDeleteTarget(null);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Không thể xóa mã giảm giá.');
      setDeleteTarget(null);
    },
  });

  const openCreateModal = () => {
    setEditing(null);
    reset({
      code: '',
      description: '',
      minSubtotal: 250000,
      discountType: 'FLAT',
      discountValue: 40000,
      maxDiscount: 100000,
      active: true,
      expiresAt: '2026-12-31',
    });
    setModalOpen(true);
  };

  const openEditModal = (v: VoucherRule) => {
    setEditing(v);
    reset({
      code: v.code,
      description: v.description,
      minSubtotal: v.minSubtotal,
      discountType: v.flatDiscount ? 'FLAT' : 'PERCENT',
      discountValue: v.flatDiscount ?? v.discountPercent ?? 10,
      maxDiscount: v.maxDiscount,
      active: v.active,
      expiresAt: v.expiresAt ? v.expiresAt.slice(0, 10) : '',
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: VoucherFormValues) => {
    try {
      const payload: VoucherUpsertPayload = {
        ...values,
        maxDiscount: values.discountType === 'PERCENT' ? values.maxDiscount : undefined,
      };
      await adminService.upsertVoucher(payload, editing?.code);
      await invalidateVouchers();
      toast.success(
        editing
          ? `Đã cập nhật mã ${payload.code.toUpperCase()}`
          : `Đã tạo mã ${payload.code.toUpperCase()} — hiển thị ngay tại Giỏ hàng!`
      );
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể lưu mã giảm giá.');
    }
  };

  const activeCount = vouchers.filter((v) => v.active).length;
  const totalUsage = vouchers.reduce((s, v) => s + v.usageCount, 0);

  return (
    <div className="space-y-5">
      <SeoHead title="Quản lý Mã giảm giá — PetCare Admin" description="Quản trị voucher PetCare." noIndex />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-3">
        <Card className="space-y-1">
          <div className="text-xs font-semibold text-ink-muted">Tổng mã giảm giá</div>
          <div className="font-heading text-2xl font-bold text-ink">{vouchers.length}</div>
        </Card>
        <Card className="space-y-1">
          <div className="text-xs font-semibold text-ink-muted">Đang kích hoạt</div>
          <div className="font-heading text-2xl font-bold text-emerald-700">{activeCount}</div>
        </Card>
        <Card className="col-span-2 sm:col-span-1 space-y-1">
          <div className="text-xs font-semibold text-ink-muted">Tổng lượt áp dụng</div>
          <div className="font-heading text-2xl font-bold text-ink">{totalUsage}</div>
        </Card>
      </div>

      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Tag className="w-5 h-5 text-ink shrink-0" aria-hidden="true" />
          <h2 className="font-serif text-lg font-semibold tracking-tight text-ink">Danh sách Voucher khuyến mãi</h2>
        </div>
        <Button variant="cta" onClick={openCreateModal}>
          <Plus className="w-4 h-4" /> Tạo mã giảm giá
        </Button>
      </Card>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {vouchers.map((v) => (
            <Card key={v.code} className="flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-surface-strong bg-surface-subtle px-2.5 py-1 font-mono text-xs font-bold text-ink">
                      <Tag className="w-3.5 h-3.5 text-primary" /> {v.code}
                    </span>
                    <Badge variant={v.active ? 'success' : 'neutral'}>
                      {v.active ? 'Đang hoạt động' : 'Tạm dừng'}
                    </Badge>
                  </div>
                  <div className="font-heading text-base font-bold text-ink">
                    {v.flatDiscount
                      ? `Giảm thẳng ${formatCurrency(v.flatDiscount)}`
                      : `Giảm ${v.discountPercent}%${v.maxDiscount ? ` (tối đa ${formatCurrency(v.maxDiscount)})` : ''}`}
                  </div>
                  <p className="text-xs text-ink-muted">{v.description}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-surface-border pt-3 text-xs">
                <div className="space-y-0.5 text-ink-muted">
                  <div>
                    Đơn tối thiểu: <strong className="text-ink">{formatCurrency(v.minSubtotal)}</strong>
                  </div>
                  <div>
                    Đã dùng: <strong className="text-ink">{v.usageCount} lượt</strong>
                    {v.expiresAt ? ` · HSD: ${formatDateVi(v.expiresAt)}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => toggleMutation.mutate(v.code)}
                  >
                    {v.active ? 'Tạm dừng' : 'Kích hoạt'}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-label={`Chỉnh sửa mã ${v.code}`}
                    onClick={() => openEditModal(v)}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </Button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(v)}
                    aria-label={`Xóa mã ${v.code}`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-surface-strong text-ink-muted hover:border-red-600 hover:text-red-600 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Upsert Voucher Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Chỉnh sửa mã ${editing.code}` : 'Tạo mã giảm giá mới'}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input
            label="Mã Voucher *"
            placeholder="VD: SPA40K, PETCARE20..."
            {...register('code')}
            error={errors.code?.message}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-ink">Loại giảm giá</label>
              <select
                {...register('discountType')}
                className="h-11 w-full rounded-xl border border-surface-strong bg-white px-3 text-sm text-ink focus:border-ink focus:outline-none"
              >
                <option value="FLAT">Giảm tiền cố định (VNĐ)</option>
                <option value="PERCENT">Giảm theo phần trăm (%)</option>
              </select>
            </div>
            <Input
              label={discountType === 'FLAT' ? 'Số tiền giảm (VNĐ) *' : 'Phần trăm giảm (%) *'}
              type="number"
              {...register('discountValue')}
              error={errors.discountValue?.message}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Đơn hàng tối thiểu (VNĐ) *"
              type="number"
              {...register('minSubtotal')}
              error={errors.minSubtotal?.message}
            />
            {discountType === 'PERCENT' ? (
              <Input
                label="Giảm tối đa (VNĐ)"
                type="number"
                {...register('maxDiscount')}
                error={errors.maxDiscount?.message}
              />
            ) : (
              <Input label="Hạn sử dụng" type="date" {...register('expiresAt')} />
            )}
          </div>

          {discountType === 'PERCENT' && (
            <Input label="Hạn sử dụng" type="date" {...register('expiresAt')} />
          )}

          <Input
            label="Mô tả ngắn hiển thị cho khách *"
            placeholder="VD: Giảm 40.000₫ cho đơn từ 250.000₫"
            {...register('description')}
            error={errors.description?.message}
          />

          <label className="inline-flex items-center gap-2 text-sm font-medium text-ink cursor-pointer">
            <input type="checkbox" {...register('active')} className="h-4 w-4 accent-emerald-700" />
            <span>Kích hoạt ngay (cho phép khách dùng tại Giỏ hàng)</span>
          </label>

          <div className="flex justify-end gap-2 border-t border-surface-border pt-4">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="cta" isLoading={isSubmitting}>
              {editing ? 'Lưu mã giảm giá' : 'Tạo mã ngay'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Xác nhận xóa mã giảm giá"
        maxWidthClass="max-w-md"
      >
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-sm text-ink-body">
              Bạn có chắc muốn xóa mã <strong className="font-mono text-ink">{deleteTarget.code}</strong>?
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
                Hủy
              </Button>
              <Button
                variant="danger"
                isLoading={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(deleteTarget.code)}
              >
                Xóa mã
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
