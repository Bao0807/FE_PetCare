'use client';

import { useEffect, useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Monitor,
  Pencil,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useNavigate } from '@lib/router-compat';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button, Card, Input, Modal, SeoHead } from '@common/components';
import { ROUTES } from '@common/constants';
import {
  cn,
  isInternalRole,
  maskAddress,
  maskEmail,
  maskPhone,
  performLogoutCleanup,
} from '@common/utils';
import { authService } from '@services/auth.service';
import { useAuthStore } from '@stores/auth.store';

const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'Vui lòng nhập họ và tên'),
  phone: z
    .string()
    .trim()
    .refine((val) => /^0\d{8,10}$/.test(val.replace(/[\s.-]/g, '')), {
      message: 'Số điện thoại Việt Nam không hợp lệ (VD: 0909123456)',
    }),
  defaultAddress: z.string().optional(),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(6, 'Vui lòng nhập mật khẩu hiện tại'),
    newPassword: z.string().min(6, 'Mật khẩu mới tối thiểu 6 ký tự'),
    confirmPassword: z.string().min(6, 'Vui lòng xác nhận mật khẩu mới'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Mật khẩu xác nhận chưa trùng khớp',
    path: ['confirmPassword'],
  });

type ProfileFormValues = z.infer<typeof profileSchema>;
type PasswordFormValues = z.infer<typeof passwordSchema>;

type MaskedFieldKey = 'email' | 'phone' | 'address';

function evaluatePasswordStrength(pwd: string): {
  level: 0 | 1 | 2 | 3;
  label: string;
  barClass: string;
  textClass: string;
} {
  if (!pwd) return { level: 0, label: '', barClass: 'bg-zinc-200', textClass: 'text-ink-muted' };
  let score = 0;
  if (pwd.length >= 6) score += 1;
  if (pwd.length >= 8 && /[A-Z]/.test(pwd) && /[0-9]/.test(pwd)) score += 1;
  if (pwd.length >= 10 && /[^A-Za-z0-9]/.test(pwd)) score += 1;

  if (score <= 1) {
    return { level: 1, label: 'Yếu', barClass: 'bg-red-600', textClass: 'text-red-600' };
  }
  if (score === 2) {
    return { level: 2, label: 'Trung bình', barClass: 'bg-amber-700', textClass: 'text-amber-700' };
  }
  return { level: 3, label: 'Mạnh', barClass: 'bg-emerald-700', textClass: 'text-emerald-700' };
}

export default function AccountProfilePage() {
  const user = useAuthStore((s) => s.user);
  const updateUser = useAuthStore((s) => s.updateUser);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [isEditing, setIsEditing] = useState(false);
  const [savingPref, setSavingPref] = useState<'vaccine' | 'promo' | null>(null);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [revealed, setRevealed] = useState<Record<MaskedFieldKey, boolean>>({
    email: false,
    phone: false,
    address: false,
  });

  const allRevealed = revealed.email && revealed.phone && revealed.address;

  const profileForm = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: user?.fullName ?? '',
      phone: user?.phone ?? '',
      defaultAddress: user?.defaultAddress ?? '',
    },
  });

  const passwordForm = useForm<PasswordFormValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const newPasswordValue = passwordForm.watch('newPassword');
  const strength = useMemo(
    () => evaluatePasswordStrength(newPasswordValue ?? ''),
    [newPasswordValue]
  );

  useEffect(() => {
    if (!user || isEditing) return;
    profileForm.reset({
      fullName: user.fullName,
      phone: user.phone,
      defaultAddress: user.defaultAddress ?? '',
    });
  }, [isEditing, profileForm, user]);

  if (!user) return null;

  const handleToggleEmailPref = async (key: 'notifyVaccineEmail' | 'notifyPromoEmail') => {
    const nextVal = !(user[key] ?? true);
    setSavingPref(key === 'notifyVaccineEmail' ? 'vaccine' : 'promo');
    try {
      const updated = await authService.updateProfile(
        {
          fullName: user.fullName,
          phone: user.phone,
          defaultAddress: user.defaultAddress ?? '',
          notifyVaccineEmail: key === 'notifyVaccineEmail' ? nextVal : (user.notifyVaccineEmail ?? true),
          notifyPromoEmail: key === 'notifyPromoEmail' ? nextVal : (user.notifyPromoEmail ?? true),
        },
        user
      );
      updateUser(updated);
      toast.success('Đã cập nhật tùy chọn nhận email thông báo.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể cập nhật tùy chọn email.');
    } finally {
      setSavingPref(null);
    }
  };

  const toggleField = (field: MaskedFieldKey) => {
    setRevealed((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  const toggleAllFields = () => {
    const next = !allRevealed;
    setRevealed({ email: next, phone: next, address: next });
  };

  const startEdit = () => {
    profileForm.reset({
      fullName: user.fullName,
      phone: user.phone,
      defaultAddress: user.defaultAddress ?? '',
    });
    setIsEditing(true);
  };

  const cancelEdit = () => {
    setIsEditing(false);
    profileForm.reset({
      fullName: user.fullName,
      phone: user.phone,
      defaultAddress: user.defaultAddress ?? '',
    });
  };

  const onSaveProfile = async (values: ProfileFormValues) => {
    try {
      const updated = await authService.updateProfile(values, user);
      updateUser(updated);
      setIsEditing(false);
      setRevealed({ email: false, phone: false, address: false });
      toast.success('Đã lưu thay đổi hồ sơ tài khoản!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể lưu thay đổi.');
    }
  };

  const onChangePassword = async (values: PasswordFormValues) => {
    try {
      const res = await authService.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      toast.success(res.message);
      passwordForm.reset();
      setPasswordModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Đổi mật khẩu thất bại.');
    }
  };

  const handleLogout = () => {
    performLogoutCleanup(queryClient);
    toast.info('Đã đăng xuất tài khoản.');
    navigate(ROUTES.HOME);
  };

  return (
    <div className="space-y-6">
      <SeoHead
        title="Hồ sơ cá nhân & Bảo mật"
        description="Quản lý thông tin tài khoản và bảo mật Beokie PetCare."
        noIndex
      />

      {/* Personal Info & Shipping Address (Privacy-first View vs Explicit Edit) */}
      <Card className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-border pb-4">
          <div className="flex items-center gap-2.5">
            <User className="w-5 h-5 text-ink shrink-0" aria-hidden="true" />
            <h1 className="font-serif text-xl font-semibold text-ink">Hồ sơ cá nhân</h1>
          </div>

          {!isEditing && (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" onClick={toggleAllFields}>
                {allRevealed ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" /> Ẩn thông tin
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" /> Hiện thông tin
                  </>
                )}
              </Button>
              <Button variant="cta" size="sm" onClick={startEdit}>
                <Pencil className="w-3.5 h-3.5" /> Chỉnh sửa
              </Button>
            </div>
          )}
        </div>

        {!isEditing ? (
          <dl className="divide-y divide-surface-border text-sm">
            <div className="grid gap-1 py-3.5 sm:grid-cols-12 sm:items-center sm:gap-4">
              <dt className="text-xs font-medium text-ink-muted sm:col-span-4">Họ và tên</dt>
              <dd className="font-semibold text-ink sm:col-span-8">{user.fullName}</dd>
            </div>

            <div className="grid gap-1 py-3.5 sm:grid-cols-12 sm:items-center sm:gap-4">
              <dt className="text-xs font-medium text-ink-muted sm:col-span-4">Email đăng nhập</dt>
              <dd className="flex items-center justify-between gap-3 sm:col-span-8">
                <span className="truncate font-medium text-ink">
                  {revealed.email ? user.email : maskEmail(user.email)}
                </span>
                <button
                  type="button"
                  onClick={() => toggleField('email')}
                  aria-label={revealed.email ? 'Ẩn email' : 'Hiện email'}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-subtle hover:text-ink transition-colors cursor-pointer"
                >
                  {revealed.email ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </dd>
            </div>

            <div className="grid gap-1 py-3.5 sm:grid-cols-12 sm:items-center sm:gap-4">
              <dt className="text-xs font-medium text-ink-muted sm:col-span-4">Số điện thoại</dt>
              <dd className="flex items-center justify-between gap-3 sm:col-span-8">
                <span className="font-medium text-ink">
                  {revealed.phone ? user.phone : maskPhone(user.phone)}
                </span>
                <button
                  type="button"
                  onClick={() => toggleField('phone')}
                  aria-label={revealed.phone ? 'Ẩn số điện thoại' : 'Hiện số điện thoại'}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-subtle hover:text-ink transition-colors cursor-pointer"
                >
                  {revealed.phone ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </dd>
            </div>

            <div className="grid gap-1 py-3.5 sm:grid-cols-12 sm:items-center sm:gap-4">
              <dt className="text-xs font-medium text-ink-muted sm:col-span-4">
                Địa chỉ giao hàng mặc định
              </dt>
              <dd className="flex items-center justify-between gap-3 sm:col-span-8">
                {user.defaultAddress ? (
                  <>
                    <span className="font-medium text-ink">
                      {revealed.address
                        ? user.defaultAddress
                        : maskAddress(user.defaultAddress)}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleField('address')}
                      aria-label={revealed.address ? 'Ẩn địa chỉ' : 'Hiện địa chỉ'}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-subtle hover:text-ink transition-colors cursor-pointer"
                    >
                      {revealed.address ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </>
                ) : (
                  <span className="text-ink-muted">Chưa thiết lập</span>
                )}
              </dd>
            </div>
          </dl>
        ) : (
          <form onSubmit={profileForm.handleSubmit(onSaveProfile)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                id="profile-fullname"
                label="Họ và tên *"
                {...profileForm.register('fullName')}
                error={profileForm.formState.errors.fullName?.message}
              />
              <Input
                id="profile-phone"
                label="Số điện thoại *"
                {...profileForm.register('phone')}
                error={profileForm.formState.errors.phone?.message}
              />
            </div>

            <Input
              id="profile-email"
              label="Email tài khoản"
              value={user.email}
              disabled
              className="bg-surface-subtle text-ink-muted cursor-not-allowed"
            />

            <Input
              id="profile-address"
              label="Địa chỉ giao hàng mặc định"
              placeholder="Số nhà, tên đường, phường/xã, quận/huyện, tỉnh/thành..."
              {...profileForm.register('defaultAddress')}
            />

            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="secondary" onClick={cancelEdit}>
                Hủy
              </Button>
              <Button type="submit" variant="cta" isLoading={profileForm.formState.isSubmitting}>
                Lưu thay đổi
              </Button>
            </div>
          </form>
        )}
      </Card>

      {/* Email Notification Preferences Card (Customer only) */}
      {!isInternalRole(user.role) && (
        <Card className="space-y-4">
          <div className="flex items-center gap-2.5 border-b border-surface-border pb-4">
            <Bell className="w-5 h-5 text-ink" aria-hidden="true" />
            <h2 className="font-serif text-xl font-semibold text-ink">Tùy chọn Email thông báo</h2>
          </div>

          <div className="divide-y divide-surface-border">
            <div className="flex items-center justify-between gap-4 py-3.5">
              <div className="space-y-0.5">
                <div className="text-sm font-semibold text-ink">Nhắc lịch tiêm phòng &amp; Spa định kỳ</div>
                <div className="text-xs text-ink-muted">
                  Tự động gửi email nhắc mũi tiêm nhắc lại và chu kỳ chăm sóc cho thú cưng của bạn.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={user.notifyVaccineEmail ?? true}
                disabled={savingPref !== null}
                onClick={() => void handleToggleEmailPref('notifyVaccineEmail')}
                className={cn(
                  'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-60',
                  (user.notifyVaccineEmail ?? true) ? 'bg-primary' : 'bg-zinc-300'
                )}
              >
                <span
                  className={cn(
                    'inline-block h-4 w-4 transform rounded-full bg-white transition-transform',
                    (user.notifyVaccineEmail ?? true) ? 'translate-x-6' : 'translate-x-1'
                  )}
                />
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 py-3.5">
              <div className="space-y-0.5">
                <div className="text-sm font-semibold text-ink">Ưu đãi Combo &amp; Tạp chí Beokie PetCare</div>
                <div className="text-xs text-ink-muted">
                  Nhận thông tin mã giảm giá thành viên và bài viết chăm sóc từ bác sĩ thú y.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={user.notifyPromoEmail ?? true}
                disabled={savingPref !== null}
                onClick={() => void handleToggleEmailPref('notifyPromoEmail')}
                className={cn(
                  'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-60',
                  (user.notifyPromoEmail ?? true) ? 'bg-primary' : 'bg-zinc-300'
                )}
              >
                <span
                  className={cn(
                    'inline-block h-4 w-4 transform rounded-full bg-white transition-transform',
                    (user.notifyPromoEmail ?? true) ? 'translate-x-6' : 'translate-x-1'
                  )}
                />
              </button>
            </div>
          </div>
        </Card>
      )}

      {/* Security & Session Card */}
      <Card className="space-y-4">
        <div className="flex items-center gap-2.5 border-b border-surface-border pb-4">
          <ShieldCheck className="w-5 h-5 text-ink" aria-hidden="true" />
          <h2 className="font-serif text-xl font-semibold text-ink">Bảo mật &amp; Phiên đăng nhập</h2>
        </div>

        <div className="divide-y divide-surface-border">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
            <div className="flex items-start gap-3">
              <KeyRound className="w-4 h-4 text-ink mt-0.5 shrink-0" aria-hidden="true" />
              <div className="space-y-0.5">
                <div className="text-sm font-semibold text-ink">Mật khẩu đăng nhập</div>
                <div className="text-xs text-ink-muted">••••••••••••</div>
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                passwordForm.reset();
                setPasswordModalOpen(true);
              }}
            >
              Đổi mật khẩu
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
            <div className="flex items-start gap-3">
              <Monitor className="w-4 h-4 text-ink mt-0.5 shrink-0" aria-hidden="true" />
              <div className="space-y-0.5">
                <div className="text-sm font-semibold text-ink">Phiên đăng nhập hiện tại</div>
                <div className="text-xs text-ink-muted">Trình duyệt này</div>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={handleLogout}>
              <LogOut className="w-3.5 h-3.5 text-red-600" />
              <span className="text-red-600">Đăng xuất</span>
            </Button>
          </div>
        </div>
      </Card>

      {/* Dedicated Change Password Modal */}
      <Modal
        open={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        title="Đổi mật khẩu tài khoản"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={passwordForm.handleSubmit(onChangePassword)} className="space-y-4">
          <Input
            id="pwd-current"
            label="Mật khẩu hiện tại *"
            type="password"
            autoComplete="current-password"
            placeholder="Nhập mật khẩu hiện tại"
            {...passwordForm.register('currentPassword')}
            error={passwordForm.formState.errors.currentPassword?.message}
          />
          <div className="space-y-2">
            <Input
              id="pwd-new"
              label="Mật khẩu mới *"
              type="password"
              autoComplete="new-password"
              placeholder="Tối thiểu 6 ký tự"
              {...passwordForm.register('newPassword')}
              error={passwordForm.formState.errors.newPassword?.message}
            />
            {strength.level > 0 && (
              <div className="space-y-1">
                <div className="grid grid-cols-3 gap-1.5">
                  {[1, 2, 3].map((step) => (
                    <span
                      key={step}
                      className={cn(
                        'h-1.5 rounded-full transition-colors',
                        step <= strength.level ? strength.barClass : 'bg-zinc-200'
                      )}
                    />
                  ))}
                </div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-ink-muted">Độ mạnh mật khẩu</span>
                  <span className={cn('font-semibold', strength.textClass)}>{strength.label}</span>
                </div>
              </div>
            )}
          </div>
          <Input
            id="pwd-confirm"
            label="Xác nhận mật khẩu mới *"
            type="password"
            autoComplete="new-password"
            placeholder="Nhập lại mật khẩu mới"
            {...passwordForm.register('confirmPassword')}
            error={passwordForm.formState.errors.confirmPassword?.message}
          />

          <div className="flex justify-end gap-2 border-t border-surface-border pt-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setPasswordModalOpen(false)}
            >
              Hủy
            </Button>
            <Button type="submit" variant="cta" isLoading={passwordForm.formState.isSubmitting}>
              Cập nhật mật khẩu
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
