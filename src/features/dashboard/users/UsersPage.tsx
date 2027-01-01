'use client';

import { useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import {
  Edit2,
  KeyRound,
  MapPin,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@common/components';
import type {
  AdminUserCreatePayload,
  AdminUserRecord,
  AdminUserUpdatePayload,
  UserRole,
} from '@common/types';
import { cn, formatDateVi, matchesVietnameseQuery } from '@common/utils';
import { adminService } from '@services/admin.service';
import { branchService } from '@services/branch.service';
import { useAuthStore } from '@stores/auth.store';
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
  QuickFilterCards,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  StatusBadge,
  Switch,
  TableSkeleton,
  type DashboardColumnDef,
  type QuickFilterCardItem,
} from '../components/ui';

type QuickRoleFilter = 'ALL' | UserRole;

const ROLE_META: Record<
  UserRole,
  { label: string; tone: 'indigo' | 'sky' | 'emerald' | 'slate'; shortDesc: string }
> = {
  ADMIN: {
    label: 'Quản trị viên',
    tone: 'indigo',
    shortDesc: 'Toàn quyền điều hành, catalog, nhân sự & BI',
  },
  STAFF: {
    label: 'Nhân viên quầy',
    tone: 'sky',
    shortDesc: 'Check-in QR lịch hẹn tại chi nhánh được gán',
  },
  ANALYTICS_VIEWER: {
    label: 'Chỉ xem BI',
    tone: 'emerald',
    shortDesc: 'Xem báo cáo Tổng quan BI ở chế độ chỉ đọc',
  },
  CUSTOMER: {
    label: 'Khách hàng',
    tone: 'slate',
    shortDesc: 'Mua sắm, đặt lịch & giới thiệu Affiliate',
  },
};

const userFormSchema = z
  .object({
    mode: z.enum(['create', 'edit']),
    fullName: z.string().trim().min(2, 'Nhập họ và tên tối thiểu 2 ký tự').max(150),
    email: z.string().trim().email('Email không đúng định dạng'),
    phone: z.string().trim().min(9, 'Số điện thoại tối thiểu 9 ký tự').max(30),
    role: z.enum(['STAFF', 'ADMIN', 'ANALYTICS_VIEWER', 'CUSTOMER']),
    branchId: z.string().optional(),
    password: z.string().optional(),
    active: z.boolean(),
  })
  .superRefine((val, ctx) => {
    if (val.role === 'STAFF' && !val.branchId?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Nhân viên quầy (STAFF) bắt buộc phải chọn chi nhánh phụ trách.',
        path: ['branchId'],
      });
    }
    const pwd = val.password?.trim() ?? '';
    if (val.mode === 'create' && pwd.length < 6) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Mật khẩu khởi tạo tối thiểu 6 ký tự.',
        path: ['password'],
      });
    }
    if (val.mode === 'edit' && pwd.length > 0 && pwd.length < 6) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Mật khẩu mới tối thiểu 6 ký tự.',
        path: ['password'],
      });
    }
  });

type UserFormValues = z.infer<typeof userFormSchema>;

export default function UsersPage() {
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((s) => s.user);

  const [roleFilter, setRoleFilter] = useState<QuickRoleFilter>('ALL');
  const [branchFilter, setBranchFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUserRecord | null>(null);
  const [deletingUser, setDeletingUser] = useState<AdminUserRecord | null>(null);

  const usersQuery = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => adminService.getUsers(),
  });

  const branchesQuery = useQuery({
    queryKey: ['branches'],
    queryFn: () => branchService.getBranches(),
    staleTime: 5 * 60_000,
  });

  const users = usersQuery.data ?? [];
  const branches = branchesQuery.data ?? [];

  const counts = useMemo(
    () => ({
      all: users.length,
      staff: users.filter((u) => u.role === 'STAFF').length,
      admin: users.filter((u) => u.role === 'ADMIN').length,
      customer: users.filter((u) => u.role === 'CUSTOMER').length,
    }),
    [users]
  );

  const quickFilterItems: QuickFilterCardItem<QuickRoleFilter>[] = [
    { key: 'ALL', label: 'Tất cả tài khoản', count: counts.all, icon: Users },
    {
      key: 'STAFF',
      label: 'Nhân viên quầy',
      count: counts.staff,
      icon: UserCheck,
      iconClassName: 'text-sky-600',
    },
    {
      key: 'ADMIN',
      label: 'Quản trị viên',
      count: counts.admin,
      icon: ShieldCheck,
      iconClassName: 'text-indigo-600',
    },
    {
      key: 'CUSTOMER',
      label: 'Khách hàng',
      count: counts.customer,
      icon: ShoppingBag,
      iconClassName: 'text-slate-600',
    },
  ];

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (branchFilter !== 'ALL' && u.branchId !== branchFilter) return false;
      if (search.trim()) {
        return matchesVietnameseQuery(
          `${u.fullName} ${u.email} ${u.phone} ${u.branchName ?? ''} ${u.referralCode}`,
          search
        );
      }
      return true;
    });
  }, [users, roleFilter, branchFilter, search]);

  const invalidateUsers = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-audit-logs'] });
  };

  const toggleMutation = useMutation({
    mutationFn: (id: string) => adminService.toggleUserActive(id),
    onSuccess: (updated) => {
      toast.success(
        updated.active
          ? `Đã mở khóa tài khoản ${updated.email}.`
          : `Đã tạm khóa tài khoản ${updated.email}.`
      );
      invalidateUsers();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Không thể đổi trạng thái.'),
  });

  const saveMutation = useMutation({
    mutationFn: ({
      id,
      createPayload,
      updatePayload,
    }: {
      id?: string;
      createPayload?: AdminUserCreatePayload;
      updatePayload?: AdminUserUpdatePayload;
    }) => {
      if (id && updatePayload) return adminService.updateUser(id, updatePayload);
      if (createPayload) return adminService.createUser(createPayload);
      throw new Error('Thiếu dữ liệu lưu tài khoản.');
    },
    onSuccess: (_, vars) => {
      toast.success(vars.id ? 'Đã cập nhật tài khoản.' : 'Đã tạo tài khoản mới.');
      setDialogOpen(false);
      setEditingUser(null);
      invalidateUsers();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Không thể lưu tài khoản.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminService.deleteUser(id),
    onSuccess: () => {
      toast.success('Đã xóa tài khoản.');
      setDeletingUser(null);
      invalidateUsers();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Không thể xóa tài khoản.'),
  });

  const form = useForm<UserFormValues>({
    resolver: zodResolver(userFormSchema),
    defaultValues: {
      mode: 'create',
      fullName: '',
      email: '',
      phone: '',
      role: 'STAFF',
      branchId: '',
      password: '',
      active: true,
    },
  });

  const watchedRole = form.watch('role');

  const openCreateDialog = () => {
    setEditingUser(null);
    form.reset({
      mode: 'create',
      fullName: '',
      email: '',
      phone: '',
      role: 'STAFF',
      branchId: branches[0]?.id ?? '',
      password: '',
      active: true,
    });
    setDialogOpen(true);
  };

  const openEditDialog = (user: AdminUserRecord) => {
    setEditingUser(user);
    form.reset({
      mode: 'edit',
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      role: user.role,
      branchId: user.branchId ?? '',
      password: '',
      active: user.active,
    });
    setDialogOpen(true);
  };

  const isEditingSelf = Boolean(editingUser && currentUser?.id === editingUser.id);

  const columns: DashboardColumnDef<AdminUserRecord>[] = [
    {
      accessorKey: 'fullName',
      header: 'Nhân sự / Tài khoản',
      cell: ({ row }) => {
        const u = row.original;
        const isSelf = currentUser?.id === u.id;
        return (
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-sm font-semibold text-ink">{u.fullName}</span>
              {isSelf && (
                <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                  Bạn
                </span>
              )}
            </div>
            <p className="text-xs text-ink-muted">{u.email}</p>
            <p className="text-[11px] text-ink-subtle tabular-nums">{u.phone}</p>
          </div>
        );
      },
    },
    {
      accessorKey: 'role',
      header: 'Vai trò',
      meta: { className: 'w-[155px]' },
      cell: ({ row }) => {
        const meta = ROLE_META[row.original.role];
        return <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>;
      },
    },
    {
      accessorKey: 'branchName',
      header: 'Chi nhánh phụ trách',
      cell: ({ row }) => {
        const u = row.original;
        if (u.role === 'STAFF') {
          if (u.branchName) {
            return (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-body">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span>{u.branchName}</span>
              </span>
            );
          }
          return (
            <StatusBadge tone="amber">Chưa gán chi nhánh</StatusBadge>
          );
        }
        if (u.role === 'ADMIN') {
          return <span className="text-xs text-ink-muted">Toàn hệ thống</span>;
        }
        if (u.role === 'ANALYTICS_VIEWER') {
          return <span className="text-xs text-ink-muted">Chỉ xem BI</span>;
        }
        return <span className="text-xs text-ink-subtle">—</span>;
      },
    },
    {
      id: 'activity',
      header: 'Hoạt động',
      enableSorting: false,
      meta: { align: 'right', className: 'w-[140px]' },
      cell: ({ row }) => {
        const u = row.original;
        return (
          <div className="space-y-0.5 text-right text-xs tabular-nums">
            {u.role === 'STAFF' || u.role === 'ADMIN' ? (
              <p className="inline-flex items-center justify-end gap-1 font-medium text-ink">
                <QrCode className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
                <span>{u.checkinCount} lượt QR</span>
              </p>
            ) : (
              <p className="font-medium text-ink">{u.orderCount} đơn hàng</p>
            )}
            <p className="text-[11px] text-ink-subtle">Từ {formatDateVi(u.createdAt)}</p>
          </div>
        );
      },
    },
    {
      accessorKey: 'active',
      header: 'Trạng thái',
      meta: { align: 'center', className: 'w-[100px]' },
      cell: ({ row }) => {
        const u = row.original;
        const isSelf = currentUser?.id === u.id;
        return (
          <div className="inline-flex items-center justify-center">
            <Switch
              checked={u.active}
              disabled={toggleMutation.isPending || isSelf}
              onCheckedChange={() => toggleMutation.mutate(u.id)}
              aria-label={`${u.active ? 'Khóa' : 'Mở khóa'} tài khoản ${u.email}`}
              title={
                isSelf
                  ? 'Không thể tự khóa tài khoản đang đăng nhập'
                  : u.active
                    ? 'Đang hoạt động — bấm để tạm khóa'
                    : 'Đang tạm khóa — bấm để mở khóa'
              }
            />
          </div>
        );
      },
    },
    {
      id: 'actions',
      header: 'Thao tác',
      enableSorting: false,
      meta: { align: 'right', className: 'w-[104px]' },
      cell: ({ row }) => {
        const u = row.original;
        const isSelf = currentUser?.id === u.id;
        return (
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => openEditDialog(u)}
              aria-label={`Sửa tài khoản ${u.email}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-surface-border bg-white text-ink-body hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer"
            >
              <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={isSelf}
              onClick={() => setDeletingUser(u)}
              aria-label={`Xóa tài khoản ${u.email}`}
              title={
                isSelf
                  ? 'Không thể tự xóa tài khoản đang đăng nhập'
                  : `Xóa tài khoản ${u.email}`
              }
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-surface-border bg-white text-red-700 hover:border-red-300 hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      },
    },
  ];

  const hasActiveFilter = roleFilter !== 'ALL' || branchFilter !== 'ALL' || Boolean(search.trim());

  return (
    <div className="space-y-5">
      <QuickFilterCards
        items={quickFilterItems}
        activeKey={roleFilter}
        onSelect={setRoleFilter}
        ariaLabel="Lọc nhanh theo vai trò tài khoản"
      />

      {/* Toolbar */}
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
              placeholder="Tìm tên, email, SĐT, chi nhánh..."
              aria-label="Tìm kiếm nhân sự hoặc tài khoản"
              className="h-9 w-full rounded-lg border border-surface-border bg-white pl-9 pr-3 text-sm text-ink placeholder:text-ink-subtle focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div className="w-full sm:w-48">
            <Select value={roleFilter} onValueChange={(v) => setRoleFilter(v as QuickRoleFilter)}>
              <SelectTrigger aria-label="Lọc theo vai trò">
                <SelectValue placeholder="Tất cả vai trò" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Tất cả vai trò</SelectItem>
                <SelectItem value="STAFF">Nhân viên quầy</SelectItem>
                <SelectItem value="ADMIN">Quản trị viên</SelectItem>
                <SelectItem value="ANALYTICS_VIEWER">Chỉ xem BI</SelectItem>
                <SelectItem value="CUSTOMER">Khách hàng</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="w-full sm:w-56">
            <Select value={branchFilter} onValueChange={setBranchFilter}>
              <SelectTrigger aria-label="Lọc theo chi nhánh phụ trách">
                <SelectValue placeholder="Tất cả chi nhánh" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Tất cả chi nhánh</SelectItem>
                {branches.map((branch) => (
                  <SelectItem key={branch.id} value={branch.id}>
                    {branch.name}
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
          className="h-9 min-h-9 shrink-0 rounded-lg px-4 text-xs"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Thêm nhân sự
        </Button>
      </div>

      {/* DataTable */}
      {usersQuery.isError ? (
        <ErrorState
          title="Không thể tải danh sách nhân sự & tài khoản"
          message={
            usersQuery.error instanceof Error
              ? usersQuery.error.message
              : 'Lỗi kết nối máy chủ.'
          }
          onRetry={() => void usersQuery.refetch()}
        />
      ) : usersQuery.isLoading ? (
        <TableSkeleton rows={6} />
      ) : (
        <DataTable
          data={filteredUsers}
          columns={columns}
          caption="Danh sách nhân sự và tài khoản PetCare"
          tableClassName="min-w-[860px]"
          getRowId={(u) => u.id}
          emptyState={
            <EmptyState
              title={hasActiveFilter ? 'Không tìm thấy tài khoản phù hợp' : 'Chưa có tài khoản nào'}
              description={
                hasActiveFilter
                  ? 'Thử thay đổi bộ lọc vai trò, chi nhánh hoặc từ khóa tìm kiếm.'
                  : 'Nhấn Thêm nhân sự để cấp tài khoản cho nhân viên chi nhánh.'
              }
            />
          }
        />
      )}

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingUser ? `Cập nhật: ${editingUser.fullName}` : 'Thêm nhân sự / tài khoản mới'}
            </DialogTitle>
            <DialogDescription>
              Cấp quyền truy cập và phân công chi nhánh trực quầy Check-in QR cho nhân viên.
            </DialogDescription>
          </DialogHeader>

          <form
            id="user-upsert-form"
            onSubmit={form.handleSubmit((values) => {
              if (editingUser) {
                saveMutation.mutate({
                  id: editingUser.id,
                  updatePayload: {
                    fullName: values.fullName.trim(),
                    phone: values.phone.trim(),
                    role: values.role,
                    branchId: values.role === 'STAFF' ? values.branchId || null : null,
                    newPassword: values.password?.trim() ? values.password.trim() : undefined,
                    active: values.active,
                  },
                });
              } else {
                saveMutation.mutate({
                  createPayload: {
                    fullName: values.fullName.trim(),
                    email: values.email.trim().toLowerCase(),
                    phone: values.phone.trim(),
                    password: values.password?.trim() ?? '',
                    role: values.role,
                    branchId: values.role === 'STAFF' ? values.branchId || null : null,
                    active: values.active,
                  },
                });
              }
            })}
            className="flex-1 overflow-y-auto px-6 py-5 space-y-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="u-name" className="text-xs font-semibold text-ink-body">
                  Họ và tên *
                </label>
                <input
                  id="u-name"
                  {...form.register('fullName')}
                  placeholder="VD: Nguyễn Thu Hà"
                  className="h-9 w-full rounded-lg border border-surface-border px-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
                {form.formState.errors.fullName && (
                  <p className="text-xs text-red-600">{form.formState.errors.fullName.message}</p>
                )}
              </div>

              <div className="space-y-1">
                <label htmlFor="u-phone" className="text-xs font-semibold text-ink-body">
                  Số điện thoại *
                </label>
                <input
                  id="u-phone"
                  {...form.register('phone')}
                  placeholder="VD: 0909 333 444"
                  className="h-9 w-full rounded-lg border border-surface-border px-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
                {form.formState.errors.phone && (
                  <p className="text-xs text-red-600">{form.formState.errors.phone.message}</p>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="u-email" className="text-xs font-semibold text-ink-body">
                Email đăng nhập *
              </label>
              <input
                id="u-email"
                type="email"
                disabled={Boolean(editingUser)}
                {...form.register('email')}
                placeholder="VD: nhanvien.q1@petcare.vn"
                className={cn(
                  'h-9 w-full rounded-lg border border-surface-border px-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20',
                  editingUser && 'bg-surface-subtle text-ink-muted cursor-not-allowed'
                )}
              />
              {form.formState.errors.email && (
                <p className="text-xs text-red-600">{form.formState.errors.email.message}</p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <span className="text-xs font-semibold text-ink-body">Vai trò *</span>
                <Controller
                  control={form.control}
                  name="role"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      disabled={isEditingSelf}
                      onValueChange={(val) => {
                        field.onChange(val);
                        if (val === 'STAFF' && !form.getValues('branchId') && branches[0]) {
                          form.setValue('branchId', branches[0].id);
                        }
                      }}
                    >
                      <SelectTrigger aria-label="Chọn vai trò tài khoản">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="STAFF">Nhân viên quầy (STAFF)</SelectItem>
                        <SelectItem value="ADMIN">Quản trị viên (ADMIN)</SelectItem>
                        <SelectItem value="ANALYTICS_VIEWER">Chỉ xem BI (ANALYTICS_VIEWER)</SelectItem>
                        <SelectItem value="CUSTOMER">Khách hàng (CUSTOMER)</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
                <p className="text-[11px] text-ink-muted">{ROLE_META[watchedRole].shortDesc}</p>
              </div>

              {watchedRole === 'STAFF' ? (
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-ink-body">Chi nhánh phụ trách *</span>
                  <Controller
                    control={form.control}
                    name="branchId"
                    render={({ field }) => (
                      <Select value={field.value || ''} onValueChange={field.onChange}>
                        <SelectTrigger aria-label="Chọn chi nhánh cho nhân viên">
                          <SelectValue placeholder="Chọn chi nhánh..." />
                        </SelectTrigger>
                        <SelectContent>
                          {branches.map((br) => (
                            <SelectItem key={br.id} value={br.id}>
                              {br.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {form.formState.errors.branchId && (
                    <p className="text-xs text-red-600">{form.formState.errors.branchId.message}</p>
                  )}
                </div>
              ) : (
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-ink-body">Phạm vi chi nhánh</span>
                  <div className="flex h-9 items-center rounded-lg border border-surface-border bg-surface-subtle px-3 text-xs text-ink-muted">
                    {watchedRole === 'ADMIN'
                      ? 'Quản lý toàn bộ các chi nhánh'
                      : watchedRole === 'ANALYTICS_VIEWER'
                        ? 'Xem số liệu toàn hệ thống'
                        : 'Không gắn chi nhánh nội bộ'}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-1">
              <label
                htmlFor="u-password"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-body"
              >
                <KeyRound className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                <span>
                  {editingUser
                    ? 'Đặt lại mật khẩu mới (để trống nếu giữ nguyên)'
                    : 'Mật khẩu khởi tạo *'}
                </span>
              </label>
              <input
                id="u-password"
                type="password"
                autoComplete="new-password"
                {...form.register('password')}
                placeholder={editingUser ? 'Nhập mật khẩu mới nếu cần cấp lại...' : 'Tối thiểu 6 ký tự'}
                className="h-9 w-full rounded-lg border border-surface-border px-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              {form.formState.errors.password && (
                <p className="text-xs text-red-600">{form.formState.errors.password.message}</p>
              )}
            </div>

            <Controller
              control={form.control}
              name="active"
              render={({ field }) => (
                <label className="flex items-center justify-between gap-3 rounded-xl border border-surface-border bg-surface-subtle/60 px-4 py-3 cursor-pointer">
                  <div>
                    <p className="text-sm font-medium text-ink">Trạng thái kích hoạt</p>
                    <p className="text-xs text-ink-muted">
                      {isEditingSelf
                        ? 'Không thể tự khóa tài khoản Quản trị đang đăng nhập.'
                        : 'Tắt để tạm khóa đăng nhập và quét QR check-in.'}
                    </p>
                  </div>
                  <Switch
                    checked={field.value}
                    disabled={isEditingSelf}
                    onCheckedChange={field.onChange}
                    aria-label="Kích hoạt tài khoản"
                  />
                </label>
              )}
            />
          </form>

          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setDialogOpen(false)}
              className="h-9 min-h-9 rounded-lg px-4 text-xs"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              form="user-upsert-form"
              variant="cta"
              size="sm"
              isLoading={saveMutation.isPending}
              className="h-9 min-h-9 rounded-lg px-4 text-xs"
            >
              {editingUser ? 'Lưu thay đổi' : 'Tạo tài khoản'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <AlertDialog
        open={Boolean(deletingUser)}
        onOpenChange={(open) => !open && setDeletingUser(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xác nhận xóa tài khoản?</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn chắc chắn muốn xóa tài khoản{' '}
              <strong className="text-ink">{deletingUser?.fullName}</strong> (
              <span className="font-mono">{deletingUser?.email}</span>)? Nếu tài khoản đã phát sinh
              đơn hàng hoặc check-in, hãy chọn Tạm khóa thay vì xóa.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy bỏ</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingUser && deleteMutation.mutate(deletingUser.id)}
              className="bg-red-600 hover:bg-red-700"
            >
              Xác nhận xóa
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
