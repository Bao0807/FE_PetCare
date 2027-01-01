'use client';

import { useMemo } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CalendarCheck,
  Check,
  Clock,
  Gift,
  Info,
  MapPin,
  PawPrint,
  Plus,
  QrCode,
  RotateCcw,
  Scissors,
  ShieldAlert,
} from 'lucide-react';
import { Link, useLocation } from '@lib/router-compat';
import {
  Badge,
  Breadcrumb,
  Button,
  Card,
  Container,
  Input,
  PriceDisplay,
  SeoHead,
} from '@common/components';
import { buttonVariants } from '@common/components/ui/Button';
import { ROUTES } from '@common/constants';
import {
  addMinutesToTime,
  canAccessAdminDashboard,
  canAccessStaffCheckin,
  cn,
  computeComboProductSavings,
  formatCurrency,
  formatDateVi,
  formatServiceDuration,
  getInternalRoleLabel,
  getNextDays,
  getPurchasableStock,
  isInternalRole,
  isOvernightService,
  parseBranchClosingTime,
  resolveImageUrl,
} from '@common/utils';
import { useAuthStore } from '@stores/auth.store';
import { TimeSlotGrid } from './components/TimeSlotGrid';
import { useBookingFlow } from './hooks/useBookingFlow';

export default function BookingPage() {
  const user = useAuthStore((s) => s.user);
  const flow = useBookingFlow();
  const location = useLocation();
  const nextDays = useMemo(() => getNextDays(7), []);
  const estimatedTotal = flow.estimatedTotal;

  if (isInternalRole(user?.role)) {
    const roleLabel = getInternalRoleLabel(user?.role);
    return (
      <>
        <SeoHead
          title="Đặt lịch dịch vụ"
          description="Chức năng đặt lịch chỉ dành cho tài khoản Khách hàng."
          noIndex
        />
        <Container className="py-12">
          <Card className="mx-auto max-w-md space-y-5 py-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-ink text-white">
              <ShieldAlert className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink">
                Chức năng đặt lịch đã vô hiệu hóa
              </h1>
              <p className="text-sm text-ink-muted leading-relaxed">
                Tài khoản <strong>{roleLabel}</strong> chỉ được xem danh mục dịch vụ, sản phẩm và thao tác nghiệp vụ nội bộ, không thực hiện đặt lịch hẹn.
              </p>
            </div>
            <div className="flex flex-col gap-2.5 pt-1">
              {canAccessStaffCheckin(user?.role) && (
                <Link
                  to={ROUTES.STAFF_CHECKIN}
                  className={buttonVariants({ variant: 'cta', size: 'lg', fullWidth: true })}
                >
                  <QrCode className="w-4 h-4" /> Mở Cổng Check-in QR
                </Link>
              )}
              {canAccessAdminDashboard(user?.role) && (
                <Link
                  to={ROUTES.ADMIN_DASHBOARD}
                  className={buttonVariants({ variant: 'primary', size: 'lg', fullWidth: true })}
                >
                  <BarChart3 className="w-4 h-4" /> Mở Bảng điều khiển Admin
                </Link>
              )}
              <Link
                to={ROUTES.SERVICES}
                className={buttonVariants({ variant: 'secondary', size: 'lg', fullWidth: true })}
              >
                <Scissors className="w-4 h-4" /> Xem danh mục dịch vụ
              </Link>
            </div>
          </Card>
        </Container>
      </>
    );
  }

  const isHotel = isOvernightService(
    flow.selectedService?.durationMinutes,
    flow.selectedService?.category
  );
  const serviceDurationLabel = flow.selectedService
    ? formatServiceDuration(flow.selectedService.durationMinutes, flow.selectedService.category)
    : '';
  const estimatedFinishTime =
    flow.selectedSlot && flow.selectedService && !isHotel
      ? flow.selectedSlot.estimatedEndTime ??
      addMinutesToTime(flow.selectedSlot.startTime, flow.selectedService.durationMinutes)
      : null;
  const closingInfo = parseBranchClosingTime(flow.selectedBranch?.openHours);
  const loginRedirect = encodeURIComponent(`${location.pathname}${location.search}`);

  return (
    <>
      <SeoHead
        title="Đặt lịch Spa & Khám Thú y theo Khung giờ Trống Thực tế"
        description="Chọn chi nhánh PetCare gần bạn, giữ khung giờ trống thực tế, check-in QR nhanh và nhận ưu đãi mua kèm thức ăn giảm 10%."
        canonicalPath={ROUTES.BOOKING}
      />
      <Container className="py-6 sm:py-8 pb-40 min-[390px]:pb-28 lg:pb-8 space-y-6">
        <Breadcrumb items={[{ label: 'Đặt lịch dịch vụ' }]} />
        <h1 className="inline-flex items-center gap-2.5 sm:gap-3 font-serif text-2xl sm:text-4xl font-semibold tracking-tight text-ink">
          <CalendarCheck className="w-6 h-6 sm:w-8 sm:h-8 text-ink shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>Đặt lịch Spa &amp; Khám định kỳ</span>
        </h1>

        {!flow.isAuthenticated && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-surface-border bg-surface-subtle px-4 py-3 text-xs sm:text-sm text-ink-body">
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
              <span>
                Cần đăng nhập để giữ chỗ &amp; thanh toán. Thông tin bạn chọn bên dưới sẽ được tự động lưu tạm khi chuyển sang trang đăng nhập.
              </span>
            </div>
            <Link
              to={`${ROUTES.LOGIN}?redirect=${loginRedirect}`}
              className="font-semibold text-primary hover:underline shrink-0"
            >
              Đăng nhập ngay
            </Link>
          </div>
        )}

        {flow.activeCombo && flow.selectedService?.id === flow.activeCombo.serviceId && (
          <div className="flex items-center gap-2 rounded-2xl border border-ink bg-white px-4 py-3 text-xs text-ink sm:text-sm">
            <Gift className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>
              Đang đặt gói <strong>{flow.activeCombo.name}</strong> — trọn gói chỉ{' '}
              <strong className="text-emerald-700">{formatCurrency(flow.activeCombo.comboPrice)}</strong>{' '}
              {flow.isComboPairActive
                ? '(đã áp dụng kèm sản phẩm & nhận miễn phí tại quầy).'
                : '(chọn lại sản phẩm trong gói ở cột bên phải để hưởng đúng giá Combo).'}
            </span>
          </div>
        )}

        {flow.activeCombo && flow.comboLostDueToServiceChange && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs sm:text-sm text-amber-900"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Bạn đã đổi dịch vụ khỏi gói <strong>{flow.activeCombo.name}</strong> nên ưu đãi giá Combo ({formatCurrency(flow.activeCombo.comboPrice)}) không còn áp dụng. Sản phẩm mua kèm được tính theo mức giảm 10% — tạm tính mới:{' '}
                <strong>{formatCurrency(estimatedTotal)}</strong>.
              </span>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={flow.restoreComboService}
              className="shrink-0 bg-white"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Khôi phục gói Combo
            </Button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="min-w-0 space-y-6 lg:col-span-8">
            <Card className="min-w-0 space-y-4">
              <h2 className="font-serif text-xl font-semibold text-ink">1. Chọn Chi nhánh &amp; Dịch vụ</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="min-w-0 space-y-1.5">
                  <label htmlFor="branch-select" className="block text-sm font-medium text-ink">
                    Chi nhánh PetCare
                  </label>
                  <select
                    id="branch-select"
                    name="branchId"
                    value={flow.branchId}
                    onChange={(e) => flow.setBranchId(e.target.value)}
                    className="h-11 w-full rounded-xl border border-surface-strong bg-white px-3 text-base sm:text-sm font-medium text-ink focus:border-ink focus:outline-none"
                  >
                    {flow.branches.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
                <div className="min-w-0 space-y-1.5">
                  <label htmlFor="service-select" className="block text-sm font-medium text-ink">
                    Dịch vụ
                  </label>
                  <select
                    id="service-select"
                    name="serviceId"
                    value={flow.serviceId}
                    onChange={(e) => flow.setServiceId(e.target.value)}
                    className="h-11 w-full rounded-xl border border-surface-strong bg-white px-3 text-base sm:text-sm font-medium text-ink focus:border-ink focus:outline-none"
                  >
                    {flow.services.map((s) => (
                      <option key={s.id} value={s.id}>{s.name} ({formatCurrency(s.price)})</option>
                    ))}
                  </select>
                </div>
              </div>
              {flow.selectedBranch && flow.selectedService && (
                <div aria-live="polite" className="mt-3 space-y-1 rounded-xl bg-surface-subtle p-3 text-sm break-words sm:hidden">
                  <p className="font-semibold text-ink">{flow.selectedService.name} · {formatCurrency(flow.selectedService.price)}</p>
                  <p>{flow.selectedBranch.name}</p>
                  <p className="text-xs text-ink-muted">{flow.selectedBranch.address}</p>
                </div>
              )}
            </Card>

            <Card className="min-w-0 overflow-hidden space-y-4">
              <div className="space-y-1">
                <h2 className="font-serif text-xl font-semibold text-ink">
                  {isHotel ? '2. Chọn Ngày & Khung giờ nhận bé (Check-in)' : '2. Chọn Ngày & Khung giờ tiếp nhận'}
                </h2>
                {flow.selectedService && (
                  <p className="inline-flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                    <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    {isHotel ? (
                      <span>
                        Khung 1 giờ dùng để tiếp nhận bé check-in tại quầy · Thời lượng lưu trú: <strong className="text-ink">{serviceDurationLabel}</strong>.
                      </span>
                    ) : (
                      <span>
                        Khung 1 giờ là khung tiếp nhận tại quầy · Thời lượng thực hiện dự kiến: <strong className="text-ink">{serviceDurationLabel}</strong> (chi nhánh đóng cửa lúc {closingInfo.label}).
                      </span>
                    )}
                  </p>
                )}
              </div>
              <div
                role="group"
                aria-label="Chọn ngày đặt lịch"
                className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-1"
              >
                {nextDays.map((d) => {
                  const isDateSelected = flow.bookingDate === d.iso;
                  return (
                    <button
                      key={d.iso}
                      type="button"
                      aria-pressed={isDateSelected}
                      aria-label={`${d.dayLabel}, ngày ${d.dateLabel}`}
                      onClick={() => flow.setBookingDate(d.iso)}
                      className={cn(
                        'shrink-0 min-w-[76px] rounded-xl border px-3 py-2 text-center transition-all duration-150 cursor-pointer active:scale-[0.98]',
                        isDateSelected
                          ? 'border-primary bg-white text-primary ring-1 ring-primary shadow-sm'
                          : 'border-surface-border bg-white text-ink hover:border-primary'
                      )}
                    >
                      <div
                        className={cn(
                          'text-xs font-medium',
                          isDateSelected ? 'text-primary' : 'text-ink-muted'
                        )}
                      >
                        {d.dayLabel}
                      </div>
                      <div className="font-heading text-sm font-bold">{d.dateLabel}</div>
                    </button>
                  );
                })}
              </div>
              <TimeSlotGrid
                slots={flow.slots}
                loading={flow.loadingSlots}
                selectedSlotId={flow.selectedSlot?.slotId}
                onSelect={flow.handleSelectSlot}
              />
            </Card>

            <Card className="min-w-0 space-y-4">
              <h2 className="font-serif text-xl font-semibold text-ink">3. Thông tin Thú cưng</h2>

              {flow.savedPets.length > 0 && (
                <div className="space-y-2.5 rounded-xl border border-surface-border bg-surface-subtle p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                      <PawPrint className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                      Chọn nhanh thú cưng đã lưu
                    </span>
                    <Link
                      to={ROUTES.ACCOUNT_PETS}
                      className="font-medium text-primary hover:underline"
                    >
                      Quản lý thú cưng
                    </Link>
                  </div>
                  <div role="group" aria-label="Thú cưng đã lưu" className="flex flex-wrap gap-2">
                    {flow.savedPets.map((pet) => {
                      const isSelected = flow.selectedPetId === pet.id;
                      return (
                        <button
                          key={pet.id}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => flow.applySavedPet(pet)}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer active:scale-[0.98]',
                            isSelected
                              ? 'border-primary bg-white text-primary ring-1 ring-primary shadow-sm'
                              : 'border-surface-strong bg-white text-ink hover:border-primary'
                          )}
                        >
                          <span>{pet.name}</span>
                          <span
                            className={cn(
                              'font-normal',
                              isSelected ? 'text-primary/80' : 'text-ink-muted'
                            )}
                          >
                            · {pet.petType === 'DOG' ? 'Chó' : 'Mèo'} · {pet.weightKg}kg
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-3">
                <Input
                  id="booking-pet-name"
                  name="petName"
                  label="Tên bé thú cưng *"
                  placeholder="Ví dụ: Mochi, Bông..."
                  value={flow.petName}
                  onChange={(e) => flow.setPetName(e.target.value)}
                />
                <div className="w-full space-y-1.5">
                  <label htmlFor="booking-pet-type" className="block text-sm font-medium text-ink">
                    Loài
                  </label>
                  <select
                    id="booking-pet-type"
                    name="petType"
                    value={flow.petType}
                    onChange={(e) => flow.setPetType(e.target.value as 'DOG' | 'CAT')}
                    className="h-11 w-full rounded-xl border border-surface-strong bg-white px-3 text-base sm:text-sm font-medium text-ink focus:border-ink focus:outline-none"
                  >
                    <option value="DOG">Chó</option>
                    <option value="CAT">Mèo</option>
                  </select>
                </div>
                <Input
                  id="booking-pet-weight"
                  name="weightKg"
                  label="Cân nặng (kg)"
                  type="number"
                  step="0.1"
                  min="0.5"
                  max="80"
                  value={flow.weightKg}
                  onChange={(e) => flow.setWeightKg(e.target.value)}
                />
              </div>
              {flow.petTypeMismatch && (
                <p className="rounded-xl border border-amber-700/30 bg-surface-subtle px-3.5 py-2 text-xs font-medium text-amber-700">
                  Lưu ý: Dịch vụ đang chọn được thiết kế riêng cho {flow.selectedService?.petType === 'DOG' ? 'Chó' : 'Mèo'}. Vui lòng kiểm tra lại dịch vụ hoặc thông tin loài thú cưng.
                </p>
              )}
              <p className="text-xs text-ink-muted">
                Giá niêm yết áp dụng cho bé dưới 5kg; phụ thu hạng cân lớn hơn sẽ được báo rõ khi kiểm tra tại quầy.
              </p>
              <Input
                id="booking-pet-notes"
                name="notes"
                label="Ghi chú sức khỏe / Lưu ý riêng"
                placeholder="Ví dụ: Bé hơi nhát máy sấy, mới tiêm mũi 1..."
                value={flow.notes}
                onChange={(e) => flow.setNotes(e.target.value)}
              />
            </Card>
          </div>

          <div className="min-w-0 space-y-5 lg:col-span-4">
            <Card className="lg:sticky lg:top-20 space-y-4">
              <h2 className="font-serif text-xl font-semibold text-ink">Tóm tắt Lịch hẹn</h2>
              {flow.selectedBranch && (
                <div className="flex items-start gap-2 text-sm text-ink-muted">
                  <MapPin className="w-4 h-4 text-ink shrink-0 mt-0.5" />
                  <span>{flow.selectedBranch.name}</span>
                </div>
              )}
              {flow.selectedService && (
                <div className="rounded-xl border border-surface-border bg-surface-subtle p-3.5 space-y-1.5">
                  <div className="font-serif text-base font-semibold text-ink">{flow.selectedService.name}</div>
                  <div className="text-xs text-ink-muted space-y-0.5">
                    <div>
                      {isHotel ? 'Nhận bé (Check-in): ' : 'Giờ tiếp nhận: '}
                      <strong className="text-ink">{formatDateVi(flow.bookingDate)}</strong> ·{' '}
                      {flow.selectedSlot ? (
                        <strong className="text-ink">
                          {flow.selectedSlot.startTime} - {flow.selectedSlot.endTime}
                        </strong>
                      ) : (
                        'Chưa chọn khung giờ'
                      )}
                    </div>
                    <div>
                      Thời lượng dự kiến: <strong className="text-ink">{serviceDurationLabel}</strong>
                      {flow.selectedSlot && estimatedFinishTime && (
                        <span>
                          {' '}
                          (dự kiến {flow.selectedSlot.startTime} – {estimatedFinishTime})
                        </span>
                      )}
                    </div>
                  </div>
                  <PriceDisplay price={flow.selectedService.price} originalPrice={flow.selectedService.originalPrice} />
                </div>
              )}

              <div className="border-t border-surface-border pt-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <Gift className="w-4 h-4 text-ink shrink-0" aria-hidden="true" />
                    <span>Mua kèm nhận tại quầy</span>
                  </div>
                  <Badge variant="danger">{flow.isComboPairActive ? 'Combo O2O' : '-10%'}</Badge>
                </div>
                <div className="space-y-2.5">
                  {flow.crossSellProducts.map((p) => {
                    const outOfStock = getPurchasableStock(p) <= 0;
                    const selected = !outOfStock && flow.selectedAddOnIds.includes(p.id);
                    const comboSavings =
                      flow.isComboPairActive && flow.activeCombo?.productId === p.id && flow.selectedService
                        ? computeComboProductSavings(flow.activeCombo, flow.selectedService.price, p.price)
                        : 0;
                    const discountedPrice =
                      comboSavings > 0 ? Math.max(0, p.price - comboSavings) : Math.round(p.price * 0.9);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        disabled={outOfStock}
                        aria-pressed={selected}
                        onClick={() => flow.toggleAddOn(p.id)}
                        className={cn(
                          'w-full flex items-center gap-3 rounded-xl border p-2.5 text-left transition-all duration-150',
                          outOfStock
                            ? 'border-surface-border bg-surface-subtle opacity-60 cursor-not-allowed'
                            : selected
                              ? 'border-primary bg-white ring-1 ring-primary shadow-sm cursor-pointer active:scale-[0.99]'
                              : 'border-surface-border bg-white hover:border-primary cursor-pointer active:scale-[0.99]'
                        )}
                      >
                        <img
                          src={resolveImageUrl(p.imageObjectKey || p.imageUrl)}
                          alt={p.name}
                          width={44}
                          height={44}
                          loading="lazy"
                          className="h-11 w-11 rounded-lg border border-surface-border bg-surface-subtle object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-serif text-sm font-semibold text-ink">{p.name}</div>
                          <div className="mt-0.5 flex items-baseline gap-1.5">
                            <span className="font-heading text-sm font-bold text-ink">
                              {formatCurrency(discountedPrice)}
                            </span>
                            <span className="text-[11px] text-ink-muted line-through">
                              {formatCurrency(p.price)}
                            </span>
                          </div>
                        </div>
                        {outOfStock ? (
                          <Badge variant="danger">Hết hàng</Badge>
                        ) : (
                          <span
                            className={cn(
                              'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors',
                              selected
                                ? 'border-primary bg-primary text-white'
                                : 'border-surface-strong bg-white text-ink'
                            )}
                            aria-hidden="true"
                          >
                            {selected ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-surface-border pt-3 font-heading text-base font-bold text-ink">
                <span>Tạm tính ({1 + flow.selectedAddOnIds.length} mục)</span>
                <span className="text-lg text-ink">{formatCurrency(estimatedTotal)}</span>
              </div>

              <Button variant="cta" size="lg" fullWidth onClick={flow.handleConfirmBooking}>
                <CalendarCheck className="w-4 h-4" /> Đặt lịch &amp; Xem giỏ hàng
              </Button>
            </Card>
          </div>
        </div>
      </Container>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-surface-border bg-white/95 backdrop-blur-md px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
        <div className="mx-auto flex max-w-lg flex-col items-stretch gap-2 min-[390px]:flex-row min-[390px]:items-center min-[390px]:justify-between">
          <div className="min-w-0 flex flex-wrap items-center justify-between gap-x-2 min-[390px]:block">
            <div className="text-[11px] font-medium text-ink-muted">
              Tạm tính ({1 + flow.selectedAddOnIds.length} mục)
            </div>
            <div className="font-heading text-base font-bold text-ink">
              {formatCurrency(estimatedTotal)}
            </div>
          </div>
          <Button variant="cta" size="md" onClick={flow.handleConfirmBooking} className="shrink-0">
            <CalendarCheck className="w-4 h-4" /> Đặt lịch ngay
          </Button>
        </div>
      </div>
    </>
  );
}
