import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { EVENT_NAMES, ROUTES } from '@common/constants';
import { useTrackEvent } from '@common/hooks';
import type { TimeSlot } from '@common/types';
import { getTodayIsoDate } from '@common/utils';
import { branchService } from '@services/branch.service';
import { catalogService } from '@services/catalog.service';
import { useAuthStore } from '@stores/auth.store';
import { useCartStore } from '@stores/cart.store';

export function useBookingFlow() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const isAuthenticated = useAuthStore((s) => Boolean(s.user && s.accessToken));
  const track = useTrackEvent();
  const addBooking = useCartStore((s) => s.addBooking);
  const addProduct = useCartStore((s) => s.addProduct);

  const [branchId, setBranchId] = useState(searchParams.get('branchId') || 'br_q1');
  const [serviceId, setServiceId] = useState(searchParams.get('serviceId') || 'srv_spa_basic');
  const [bookingDate, setBookingDate] = useState(getTodayIsoDate());
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);
  const [selectedAddOnIds, setSelectedAddOnIds] = useState<string[]>([]);
  const [petName, setPetName] = useState('');
  const [petType, setPetType] = useState<'DOG' | 'CAT'>('DOG');
  const [weightKg, setWeightKg] = useState('5');
  const [notes, setNotes] = useState('');

  const { data: branches = [] } = useQuery({
    queryKey: ['branches'],
    queryFn: () => branchService.getBranches(),
  });

  const { data: services = [] } = useQuery({
    queryKey: ['services'],
    queryFn: () => catalogService.getServices(),
  });

  const { data: slots = [], isLoading: loadingSlots } = useQuery({
    queryKey: ['time-slots', branchId, serviceId, bookingDate],
    queryFn: () => branchService.getTimeSlots(branchId, serviceId, bookingDate),
    enabled: Boolean(branchId && serviceId && bookingDate),
  });

  const { data: crossSellProducts } = useQuery({
    queryKey: ['booking-cross-sell'],
    queryFn: () => catalogService.getProducts({ page: 1, pageSize: 3 }),
  });

  const addOnList = crossSellProducts?.items ?? [];
  const selectedBranch =
    branches.find((b) => b.id === branchId || (b as { code?: string }).code === branchId) ?? branches[0];
  const selectedService =
    services.find((s) => s.id === serviceId || (s as { code?: string }).code === serviceId) ?? services[0];

  useEffect(() => {
    if (branches.length > 0 && !branches.some((b) => b.id === branchId)) {
      const matched =
        branches.find((b) => (b as { code?: string }).code === branchId) ??
        branches.find((b) => (b as { code?: string }).code === 'br_q1') ??
        branches[0];
      if (matched) setBranchId(matched.id);
    }
  }, [branches, branchId]);

  useEffect(() => {
    if (services.length > 0 && !services.some((s) => s.id === serviceId)) {
      const matched =
        services.find((s) => (s as { code?: string }).code === serviceId) ??
        services.find((s) => (s as { code?: string }).code === 'srv_spa_basic') ??
        services[0];
      if (matched) setServiceId(matched.id);
    }
  }, [services, serviceId]);

  const handleSelectSlot = (slot: TimeSlot) => {
    setSelectedSlot(slot);
    track({
      eventName: EVENT_NAMES.SELECT_TIMESLOT,
      entityType: 'SERVICE',
      entityId: serviceId,
      metadata: { branchId, bookingDate, startTime: slot.startTime },
    });
  };

  const toggleAddOn = (productId: string) => {
    setSelectedAddOnIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  const estimatedAddOnTotal = addOnList
    .filter((p) => selectedAddOnIds.includes(p.id))
    .reduce((sum, p) => sum + Math.round(p.price * 0.9), 0);

  const handleConfirmBooking = () => {
    if (!isAuthenticated) {
      toast.info('Vui lòng đăng nhập để đặt lịch dịch vụ.');
      navigate(ROUTES.LOGIN, { state: { from: `${location.pathname}${location.search}` } });
      return;
    }
    if (!selectedBranch || !selectedService) return;
    if (!selectedSlot) {
      toast.error('Vui lòng chọn khung giờ trống trước khi tiếp tục.');
      return;
    }
    if (!petName.trim()) {
      toast.error('Vui lòng nhập tên thú cưng của bạn.');
      return;
    }

    addBooking({
      serviceId: selectedService.id,
      serviceSlug: selectedService.slug,
      serviceName: selectedService.name,
      imageUrl: selectedService.imageUrl,
      branchId: selectedBranch.id,
      branchName: selectedBranch.name,
      bookingDate,
      startTime: selectedSlot.startTime,
      endTime: selectedSlot.endTime,
      unitPrice: selectedService.price,
      petInfo: {
        petName: petName.trim(),
        petType,
        weightKg: Number(weightKg) || 5,
        notes: notes.trim() || undefined,
      },
    });

    track({
      eventName: EVENT_NAMES.ADD_TO_CART,
      entityType: 'SERVICE',
      entityId: selectedService.id,
      value: selectedService.price,
      metadata: { branchId: selectedBranch.id, bookingDate, startTime: selectedSlot.startTime },
    });

    for (const prodId of selectedAddOnIds) {
      const prod = addOnList.find((p) => p.id === prodId);
      if (prod) {
        addProduct({
          productId: prod.id,
          slug: prod.slug,
          name: prod.name,
          imageUrl: prod.imageUrl,
          unitPrice: prod.price,
          quantity: 1,
          isCrossSell: true,
        });
        track({
          eventName: EVENT_NAMES.CLICK_CROSS_SELL,
          entityType: 'PRODUCT',
          entityId: prod.id,
          value: prod.price,
          metadata: { source: 'booking_wizard' },
        });
      }
    }

    toast.success(
      selectedAddOnIds.length > 0
        ? `Đã thêm lịch hẹn và ${selectedAddOnIds.length} sản phẩm mua kèm vào giỏ hàng!`
        : 'Đã thêm lịch hẹn vào giỏ hàng!'
    );
    navigate(ROUTES.CART);
  };

  return {
    branches,
    services,
    slots,
    loadingSlots,
    crossSellProducts: addOnList,
    selectedAddOnIds,
    toggleAddOn,
    estimatedAddOnTotal,
    branchId,
    setBranchId: (id: string) => {
      setBranchId(id);
      setSelectedSlot(null);
    },
    serviceId,
    setServiceId: (id: string) => {
      setServiceId(id);
      setSelectedSlot(null);
    },
    bookingDate,
    setBookingDate: (date: string) => {
      setBookingDate(date);
      setSelectedSlot(null);
    },
    selectedSlot,
    handleSelectSlot,
    petName,
    setPetName,
    petType,
    setPetType,
    weightKg,
    setWeightKg,
    notes,
    setNotes,
    selectedBranch,
    selectedService,
    handleConfirmBooking,
  };
}
