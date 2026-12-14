import { CalendarCheck, Check, Gift, MapPin, Plus } from 'lucide-react';
import {
  Breadcrumb,
  Button,
  Card,
  Container,
  Input,
  PriceDisplay,
  SeoHead,
} from '@common/components';
import { ROUTES } from '@common/constants';
import { cn, formatCurrency, formatDateVi, getNextDays } from '@common/utils';
import { TimeSlotGrid } from './components/TimeSlotGrid';
import { useBookingFlow } from './hooks/useBookingFlow';

const NEXT_DAYS = getNextDays(7);

export default function BookingPage() {
  const flow = useBookingFlow();
  const estimatedTotal = (flow.selectedService?.price ?? 0) + flow.estimatedAddOnTotal;

  return (
    <>
      <SeoHead
        title="Đặt lịch Spa & Khám Thú y theo Khung giờ Trống Thực tế"
        description="Chọn chi nhánh PetCare gần bạn, giữ khung giờ trống thực tế, check-in QR nhanh và nhận ưu đãi mua kèm thức ăn giảm 10%."
        canonicalPath={ROUTES.BOOKING}
      />
      <Container className="py-8 pb-24 lg:pb-8 space-y-6">
        <Breadcrumb items={[{ label: 'Đặt lịch dịch vụ' }]} />
        <div className="space-y-1">
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-ink">
            Đặt lịch Spa &amp; Khám định kỳ
          </h1>
          <p className="text-sm text-ink-muted">
            Chọn chi nhánh, ngày và khung giờ trống theo thời gian thực. Check-in nhanh bằng mã QR tại quầy.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="min-w-0 space-y-6 lg:col-span-8">
            <Card className="min-w-0 space-y-4">
              <h2 className="font-heading text-lg font-bold text-ink">1. Chọn Chi nhánh &amp; Dịch vụ</h2>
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
                    className="h-11 w-full rounded-xl border border-surface-strong bg-white px-3 text-sm font-medium text-ink focus:border-ink focus:outline-none"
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
                    className="h-11 w-full rounded-xl border border-surface-strong bg-white px-3 text-sm font-medium text-ink focus:border-ink focus:outline-none"
                  >
                    {flow.services.map((s) => (
                      <option key={s.id} value={s.id}>{s.name} ({formatCurrency(s.price)})</option>
                    ))}
                  </select>
                </div>
              </div>
            </Card>

            <Card className="min-w-0 overflow-hidden space-y-4">
              <h2 className="font-heading text-lg font-bold text-ink">2. Chọn Ngày &amp; Khung giờ trống</h2>
              <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                {NEXT_DAYS.map((d) => (
                  <button
                    key={d.iso}
                    type="button"
                    onClick={() => flow.setBookingDate(d.iso)}
                    className={cn(
                      'shrink-0 min-w-[76px] rounded-xl border px-3 py-2 text-center transition-colors cursor-pointer',
                      flow.bookingDate === d.iso
                        ? 'border-ink bg-ink text-white'
                        : 'border-surface-border bg-white text-ink hover:border-ink'
                    )}
                  >
                    <div className="text-xs font-medium">{d.dayLabel}</div>
                    <div className="font-heading text-sm font-bold">{d.dateLabel}</div>
                  </button>
                ))}
              </div>
              <TimeSlotGrid
                slots={flow.slots}
                loading={flow.loadingSlots}
                selectedSlotId={flow.selectedSlot?.slotId}
                onSelect={flow.handleSelectSlot}
              />
            </Card>

            <Card className="min-w-0 space-y-4">
              <h2 className="font-heading text-lg font-bold text-ink">3. Thông tin Thú cưng</h2>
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
                    className="h-11 w-full rounded-xl border border-surface-strong bg-white px-3 text-sm font-medium text-ink focus:border-ink focus:outline-none"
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
                  min="1"
                  max="50"
                  value={flow.weightKg}
                  onChange={(e) => flow.setWeightKg(e.target.value)}
                />
              </div>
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
              <h2 className="font-heading text-lg font-bold text-ink">Tóm tắt Lịch hẹn</h2>
              {flow.selectedBranch && (
                <div className="flex items-start gap-2 text-sm text-ink-muted">
                  <MapPin className="w-4 h-4 text-ink shrink-0 mt-0.5" />
                  <span>{flow.selectedBranch.name}</span>
                </div>
              )}
              {flow.selectedService && (
                <div className="rounded-xl border border-surface-border bg-surface-subtle p-3.5 space-y-1.5">
                  <div className="font-heading font-semibold text-ink">{flow.selectedService.name}</div>
                  <div className="text-xs text-ink-muted">
                    {formatDateVi(flow.bookingDate)} · {flow.selectedSlot ? `${flow.selectedSlot.startTime} - ${flow.selectedSlot.endTime}` : 'Chưa chọn khung giờ'}
                  </div>
                  <PriceDisplay price={flow.selectedService.price} originalPrice={flow.selectedService.originalPrice} />
                </div>
              )}

              <div className="border-t border-surface-border pt-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <Gift className="w-4 h-4 text-emerald-700 shrink-0" /> Chọn thêm sản phẩm nhận tại quầy (-10%)
                </div>
                <div className="space-y-2.5">
                  {flow.crossSellProducts.map((p) => {
                    const selected = flow.selectedAddOnIds.includes(p.id);
                    return (
                      <div
                        key={p.id}
                        className={cn(
                          'flex items-center justify-between gap-2.5 rounded-xl border p-2.5 text-xs transition-colors',
                          selected ? 'border-ink bg-surface-subtle' : 'border-surface-border bg-white'
                        )}
                      >
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-ink">{p.name}</div>
                          <div className="mt-1 flex items-baseline gap-2">
                            <span className="text-sm font-bold text-emerald-700">
                              {formatCurrency(Math.round(p.price * 0.9))}
                            </span>
                            <span className="text-[11px] text-ink-muted line-through">{formatCurrency(p.price)}</span>
                          </div>
                        </div>
                        <Button
                          variant={selected ? 'primary' : 'secondary'}
                          size="sm"
                          onClick={() => flow.toggleAddOn(p.id)}
                          className="shrink-0 whitespace-nowrap"
                        >
                          {selected ? <><Check className="w-3.5 h-3.5 shrink-0" /> Đã chọn</> : <><Plus className="w-3.5 h-3.5 shrink-0" /> Chọn</>}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-surface-border pt-3 font-heading text-base font-bold text-ink">
                <span>Tạm tính ({1 + flow.selectedAddOnIds.length} mục)</span>
                <span className="text-lg text-primary">{formatCurrency(estimatedTotal)}</span>
              </div>

              <Button variant="cta" size="lg" fullWidth onClick={flow.handleConfirmBooking}>
                <CalendarCheck className="w-4 h-4" /> Đặt lịch &amp; Xem giỏ hàng
              </Button>
            </Card>
          </div>
        </div>
      </Container>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-surface-border bg-white/95 backdrop-blur-md px-4 py-3 lg:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-ink-muted">
              Tạm tính ({1 + flow.selectedAddOnIds.length} mục)
            </div>
            <div className="font-heading text-base font-bold text-primary">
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
