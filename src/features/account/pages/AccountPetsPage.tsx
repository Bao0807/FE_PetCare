'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck, PawPrint, Pencil, Plus, Syringe, Trash2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from '@lib/router-compat';
import { toast } from 'sonner';
import { z } from 'zod';
import { Badge, Button, Input, Modal, SeoHead, Skeleton } from '@common/components';
import { ROUTES } from '@common/constants';
import type { PetProfile, PetUpsertPayload } from '@common/types';
import { formatDateVi, getTodayIsoDate, toLocalIsoDate } from '@common/utils';
import { authService } from '@services/auth.service';
import { useAuthStore } from '@stores/auth.store';

const petSchema = z.object({
  name: z.string().trim().min(1, 'Vui lòng nhập tên bé thú cưng'),
  petType: z.enum(['DOG', 'CAT']),
  breed: z.string().optional(),
  weightKg: z.coerce.number().min(0.5, 'Cân nặng tối thiểu 0.5 kg').max(80, 'Cân nặng không hợp lệ'),
  lastVaccineDate: z
    .string()
    .optional()
    .refine((val) => !val || val <= getTodayIsoDate(), {
      message: 'Ngày tiêm phòng không được lớn hơn ngày hôm nay',
    }),
  notes: z.string().optional(),
});

type PetFormValues = z.infer<typeof petSchema>;

function computeNextVaccineInfo(lastVaccineDate?: string): {
  nextDateIso: string;
  isSoonOrDue: boolean;
} | null {
  if (!lastVaccineDate) return null;
  const d = new Date(`${lastVaccineDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  const next = new Date(d);
  next.setFullYear(next.getFullYear() + 1);
  const nextDateIso = toLocalIsoDate(next);
  const daysLeft = (next.getTime() - Date.now()) / 86400000;
  return { nextDateIso, isSoonOrDue: daysLeft <= 45 };
}

export default function AccountPetsPage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PetProfile | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PetProfile | null>(null);

  const { data: pets = [], isLoading } = useQuery({
    queryKey: ['my-pets', user?.id],
    queryFn: () => authService.getMyPets(user?.id),
    enabled: Boolean(user),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PetFormValues>({
    resolver: zodResolver(petSchema),
  });

  const deleteMutation = useMutation({
    mutationFn: (petId: string) => authService.deletePet(petId, user?.id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['my-pets'] }),
        queryClient.invalidateQueries({ queryKey: ['my-notifications'] }),
      ]);
      toast.success('Đã xóa hồ sơ thú cưng.');
      setDeleteTarget(null);
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Không thể xóa hồ sơ thú cưng.'),
  });

  const openCreate = () => {
    setEditing(null);
    reset({
      name: '',
      petType: 'DOG',
      breed: '',
      weightKg: 4,
      lastVaccineDate: '',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (pet: PetProfile) => {
    setEditing(pet);
    const roundedWeight = Number.isFinite(pet.weightKg) ? Number(pet.weightKg.toFixed(2)) : 4;
    reset({
      name: pet.name,
      petType: pet.petType,
      breed: pet.breed ?? '',
      weightKg: roundedWeight,
      lastVaccineDate: pet.lastVaccineDate ?? '',
      notes: pet.notes ?? '',
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: PetFormValues) => {
    try {
      const payload: PetUpsertPayload = {
        name: values.name,
        petType: values.petType,
        breed: values.breed?.trim() || undefined,
        weightKg: values.weightKg,
        lastVaccineDate: values.lastVaccineDate || undefined,
        notes: values.notes?.trim() || undefined,
      };
      await authService.upsertPet(payload, user?.id, editing?.id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['my-pets'] }),
        queryClient.invalidateQueries({ queryKey: ['my-notifications'] }),
      ]);
      toast.success(
        editing ? `Đã cập nhật hồ sơ bé ${payload.name}` : `Đã thêm bé ${payload.name} vào sổ thú cưng!`
      );
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể lưu hồ sơ thú cưng.');
    }
  };

  return (
    <div className="space-y-4">
      <SeoHead
        title="Thú cưng của tôi"
        description="Quản lý hồ sơ thú cưng & lịch tiêm phòng Beokie PetCare."
        noIndex
      />

      <section
        aria-label="Hồ sơ thú cưng của tôi"
        className="overflow-hidden rounded-2xl border border-surface-border bg-white shadow-sm"
      >
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-border bg-white px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-lg bg-surface-subtle text-ink">
              <PawPrint className="size-4" aria-hidden="true" />
            </span>
            <h1 className="font-serif text-xl font-semibold tracking-tight text-ink">
              Thú cưng của tôi
            </h1>
            {!isLoading && (
              <span className="inline-flex items-center rounded-full bg-surface-subtle px-2.5 py-0.5 text-xs font-semibold text-ink-muted tabular-nums">
                {pets.length} bé
              </span>
            )}
          </div>
          <Button variant="cta" size="sm" onClick={openCreate}>
            <Plus className="w-4 h-4" aria-hidden="true" /> Thêm thú cưng
          </Button>
        </header>

        {isLoading ? (
          <div className="grid gap-4 p-4 sm:p-6 md:grid-cols-2">
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
          </div>
        ) : pets.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <div className="mb-3 grid size-11 place-items-center rounded-full border border-surface-border bg-surface-subtle text-ink-muted">
              <PawPrint className="size-5" aria-hidden="true" />
            </div>
            <p className="font-heading text-sm font-semibold text-ink">
              Chưa có hồ sơ thú cưng nào
            </p>
            <p className="mt-1 max-w-sm text-xs text-ink-muted leading-relaxed">
              Thêm thông tin bé chó/mèo để đặt lịch Spa nhanh hơn và nhận nhắc lịch tiêm phòng định kỳ.
            </p>
            <Button variant="cta" size="sm" onClick={openCreate} className="mt-4">
              <Plus className="w-4 h-4" aria-hidden="true" /> Thêm bé đầu tiên
            </Button>
          </div>
        ) : (
          <>
            <div className="max-h-[min(36rem,68dvh)] overflow-y-auto p-4 sm:p-6 petcare-scrollbar">
              <div className="grid gap-4 md:grid-cols-2">
                {pets.map((pet) => {
                  const vaccineInfo = computeNextVaccineInfo(pet.lastVaccineDate);
                  return (
                    <article
                      key={pet.id}
                      className="flex flex-col justify-between gap-4 rounded-xl border border-surface-border bg-white p-4 transition-colors hover:border-surface-strong"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="grid size-9 shrink-0 place-items-center rounded-full border border-surface-border bg-surface-subtle text-ink">
                              <PawPrint className="size-4" aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                              <h2 className="truncate font-heading text-base font-bold text-ink">
                                {pet.name}
                              </h2>
                              <p className="truncate text-xs text-ink-muted">
                                {pet.petType === 'DOG' ? 'Chó' : 'Mèo'}
                                {pet.breed ? ` · ${pet.breed}` : ''}
                                {` · ${pet.weightKg} kg`}
                              </p>
                            </div>
                          </div>
                          {vaccineInfo && (
                            <Badge variant={vaccineInfo.isSoonOrDue ? 'warning' : 'success'}>
                              {vaccineInfo.isSoonOrDue ? 'Sắp tiêm' : 'Đủ lịch'}
                            </Badge>
                          )}
                        </div>

                        {pet.notes && (
                          <p className="text-xs text-ink-body leading-relaxed">
                            <span className="font-semibold text-ink">Lưu ý:</span> {pet.notes}
                          </p>
                        )}

                        <div className="rounded-xl border border-surface-border bg-surface-subtle/60 p-3 text-xs space-y-1">
                          <div className="flex items-center gap-1.5 font-semibold text-ink">
                            <Syringe className="w-3.5 h-3.5 text-ink shrink-0" aria-hidden="true" />
                            Sổ nhắc lịch tiêm phòng
                          </div>
                          {vaccineInfo && pet.lastVaccineDate ? (
                            <div className="space-y-0.5 text-ink-muted">
                              <div>Tiêm gần nhất: {formatDateVi(pet.lastVaccineDate)}</div>
                              <div
                                className={
                                  vaccineInfo.isSoonOrDue
                                    ? 'font-semibold text-amber-700'
                                    : 'font-medium text-emerald-700'
                                }
                              >
                                Nhắc mũi kế tiếp: {formatDateVi(vaccineInfo.nextDateIso)}
                              </div>
                            </div>
                          ) : (
                            <div className="text-ink-muted">
                              Chưa có ngày tiêm gần nhất — bấm Sửa để bật nhắc lịch tự động.
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-surface-border pt-3">
                        <Link
                          to={`${ROUTES.BOOKING}?petId=${encodeURIComponent(pet.id)}`}
                          className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full bg-primary px-4 py-1.5 font-heading text-xs font-semibold text-white hover:bg-primary-hover transition-colors"
                        >
                          <CalendarCheck className="w-3.5 h-3.5" aria-hidden="true" /> Đặt lịch cho bé
                        </Link>
                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="secondary"
                            size="sm"
                            aria-label={`Chỉnh sửa bé ${pet.name}`}
                            onClick={() => openEdit(pet)}
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" /> Sửa
                          </Button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(pet)}
                            aria-label={`Xóa hồ sơ bé ${pet.name}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-surface-strong text-ink-muted hover:border-red-600 hover:text-red-600 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>

            <footer className="flex items-center justify-between border-t border-surface-border bg-surface-subtle/40 px-4 py-2.5 text-[11px] text-ink-muted sm:px-6">
              <span className="tabular-nums">Đang quản lý {pets.length} hồ sơ thú cưng</span>
              {pets.length > 4 && <span>Cuộn xuống để xem thêm</span>}
            </footer>
          </>
        )}
      </section>

      {/* Upsert Pet Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Cập nhật hồ sơ bé ${editing.name}` : 'Thêm hồ sơ thú cưng mới'}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Tên bé *" placeholder="VD: Mochi, Bông..." {...register('name')} error={errors.name?.message} />
            <div className="space-y-1.5">
              <label htmlFor="pet-modal-type" className="block text-sm font-medium text-ink">
                Loài *
              </label>
              <select
                id="pet-modal-type"
                {...register('petType')}
                className="h-11 w-full rounded-xl border border-surface-strong bg-white px-3 text-sm text-ink focus:border-ink focus:outline-none"
              >
                <option value="DOG">Chó</option>
                <option value="CAT">Mèo</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Giống (tùy chọn)" placeholder="VD: Poodle, Corgi, Anh lông ngắn..." {...register('breed')} />
            <Input
              label="Cân nặng (kg) *"
              type="number"
              step="0.1"
              {...register('weightKg')}
              error={errors.weightKg?.message}
            />
          </div>

          <Input
            label="Ngày tiêm phòng gần nhất"
            type="date"
            max={getTodayIsoDate()}
            {...register('lastVaccineDate')}
            error={errors.lastVaccineDate?.message}
          />

          <Input
            label="Ghi chú sức khỏe / Thói quen"
            placeholder="VD: Nhạy cảm da, sợ máy sấy to, dị ứng gà..."
            {...register('notes')}
          />

          <div className="flex justify-end gap-2 border-t border-surface-border pt-4">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="cta" isLoading={isSubmitting}>
              {editing ? 'Lưu hồ sơ' : 'Thêm thú cưng'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Xác nhận xóa hồ sơ thú cưng"
        maxWidthClass="max-w-md"
      >
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-sm text-ink-body">
              Bạn có chắc muốn xóa hồ sơ bé <strong className="text-ink">{deleteTarget.name}</strong> khỏi tài khoản?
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
                Xóa hồ sơ
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
