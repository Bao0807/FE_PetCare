import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { EVENT_NAMES, ROUTES } from '@common/constants';
import { useTrackEvent } from '@common/hooks';
import type { PetProfile, ProductCartItem, TimeSlot } from '@common/types';
import { computeComboProductSavings, getPurchasableStock, getTodayIsoDate } from '@common/utils';
import { authService } from '@services/auth.service';
import { branchService } from '@services/branch.service';
import { catalogService } from '@services/catalog.service';
import { useAuthStore } from '@stores/auth.store';
import { useCartStore } from '@stores/cart.store';

export function useBookingFlow() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const track = useTrackEvent();
  const user = useAuthStore((s) => s.user);
  const cartItems = useCartStore((s) => s.items);
  const addBooking = useCartStore((s) => s.addBooking);
  const addProduct = useCartStore((s) => s.addProduct);

  const comboId = searchParams.get('comboId') || '';
  const petIdParam = searchParams.get('petId') || '';
  const urlServiceId = searchParams.get('serviceId') || '';
  const urlBranchId = searchParams.get('branchId') || '';
  const comboAppliedRef = useRef<string | null>(null);
  const petAppliedRef = useRef<string | null>(null);
  const urlValidatedRef = useRef(false);

  const [branchId, setBranchId] = useState(urlBranchId || 'br_q1');
  const [serviceId, setServiceId] = useState(urlServiceId || 'srv_spa_basic');
  const [bookingDate, setBookingDate] = useState(getTodayIsoDate());
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);
  const [selectedAddOnIds, setSelectedAddOnIds] = useState<string[]>([]);
  const [selectedPetId, setSelectedPetId] = useState<string | null>(null);
  const [petName, setPetName] = useState('');
  const [petType, setPetType] = useState<'DOG' | 'CAT'>('DOG');
  const [weightKg, setWeightKg] = useState('5');
  const [notes, setNotes] = useState('');

  const { data: savedPets = [] } = useQuery({
    queryKey: ['my-pets', user?.id],
    queryFn: () => authService.getMyPets(user?.id),
    enabled: Boolean(user),
  });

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

  const { data: combos = [] } = useQuery({
    queryKey: ['combos'],
    queryFn: () => catalogService.getCombos(),
    enabled: Boolean(comboId),
  });

  const activeCombo = useMemo(
    () => (comboId ? combos.find((c) => c.id === comboId) ?? null : null),
    [comboId, combos]
  );

  const { data: crossSellProducts } = useQuery({
    queryKey: ['booking-cross-sell', Boolean(activeCombo)],
    queryFn: () => catalogService.getProducts({ page: 1, pageSize: 200 }),
  });

  const selectedBranch = branches.find((b) => b.id === branchId) ?? branches[0];
  const availableServices = useMemo(() => {
    if (!selectedBranch) return services;
    const filtered = services.filter((s) => selectedBranch.servicesAvailable.includes(s.id));
    return filtered.length > 0 ? filtered : services;
  }, [selectedBranch, services]);

  const selectedService =
    availableServices.find((s) => s.id === serviceId) ??
    services.find((s) => s.id === serviceId) ??
    availableServices[0];

  const addOnList = useMemo(() => {
    const items = crossSellProducts?.items ?? [];
    if (items.length === 0) return [];
    const prioritizedIds = [
      ...(activeCombo ? [activeCombo.productId] : []),
      ...(selectedService?.recommendedProductIds ?? []),
    ];
    const picked: typeof items = [];
    for (const id of prioritizedIds) {
      const match = items.find((p) => p.id === id);
      if (match && !picked.some((x) => x.id === match.id)) {
        picked.push(match);
      }
      if (picked.length >= 3) break;
    }
    for (const p of items) {
      if (picked.length >= 3) break;
      if (!picked.some((x) => x.id === p.id)) picked.push(p);
    }
    return picked;
  }, [activeCombo, crossSellProducts?.items, selectedService?.recommendedProductIds]);

  const applySavedPet = (pet: PetProfile) => {
    setSelectedPetId(pet.id);
    setPetName(pet.name);
    setPetType(pet.petType);
    setWeightKg(String(pet.weightKg));
    setNotes(pet.notes ?? '');
  };

  useEffect(() => {
    if (!petIdParam || petAppliedRef.current === petIdParam || savedPets.length === 0) return;
    const matched = savedPets.find((p) => p.id === petIdParam);
    if (!matched) return;
    petAppliedRef.current = petIdParam;
    applySavedPet(matched);
  }, [petIdParam, savedPets]);

  useEffect(() => {
    if (urlValidatedRef.current || branches.length === 0 || services.length === 0) return;
    urlValidatedRef.current = true;
    const targetBranch =
      branches.find((b) => b.id === branchId || (b as { code?: string }).code === branchId) ?? branches[0];
    const targetService =
      services.find((s) => s.id === serviceId || (s as { code?: string }).code === serviceId) ?? services[0];

    if (targetBranch && branchId !== targetBranch.id) {
      setBranchId(targetBranch.id);
    }
    if (targetService && targetBranch && !targetBranch.servicesAvailable.includes(targetService.id)) {
      if (urlServiceId && targetService.id === urlServiceId) {
        const compatibleBranch = branches.find((b) => b.servicesAvailable.includes(targetService.id));
        if (compatibleBranch) {
          setBranchId(compatibleBranch.id);
          setSelectedSlot(null);
          return;
        }
      }
      const fallbackSrv = services.find((s) => targetBranch.servicesAvailable.includes(s.id));
      if (fallbackSrv) {
        setServiceId(fallbackSrv.id);
      }
    } else if (targetService && serviceId !== targetService.id) {
      setServiceId(targetService.id);
    }
  }, [branchId, branches, serviceId, services, urlServiceId]);

  useEffect(() => {
    if (!activeCombo || comboAppliedRef.current === activeCombo.id || branches.length === 0 || !crossSellProducts) {
      return;
    }
    comboAppliedRef.current = activeCombo.id;
    setServiceId(activeCombo.serviceId);
    setSelectedSlot(null);

    const currentBr = branches.find((b) => b.id === branchId) ?? branches[0];
    if (currentBr && !currentBr.servicesAvailable.includes(activeCombo.serviceId)) {
      const compatibleBr = branches.find((b) => b.servicesAvailable.includes(activeCombo.serviceId));
      if (compatibleBr) {
        setBranchId(compatibleBr.id);
        toast.info(`Đã chuyển sang ${compatibleBr.name} để hỗ trợ dịch vụ trong gói Combo.`);
      }
    }

    const comboProd = crossSellProducts.items.find((p) => p.id === activeCombo.productId);
    if (comboProd && getPurchasableStock(comboProd) > 0) {
      setSelectedAddOnIds((prev) =>
        prev.includes(activeCombo.productId) ? prev : [activeCombo.productId, ...prev]
      );
    }
  }, [activeCombo, branchId, branches, crossSellProducts]);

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
    const target = addOnList.find((p) => p.id === productId);
    if (!target || getPurchasableStock(target) <= 0) {
      toast.error('Sản phẩm này hiện đã tạm hết hàng hoặc hết suất Flash Sale.');
      return;
    }
    setSelectedAddOnIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  const isComboPairActive = Boolean(
    activeCombo &&
      selectedService?.id === activeCombo.serviceId &&
      selectedAddOnIds.includes(activeCombo.productId)
  );

  const estimatedTotal = useMemo(() => {
    const srvPrice = selectedService?.price ?? 0;
    const selectedProds = addOnList.filter((p) => selectedAddOnIds.includes(p.id) && p.stock > 0);
    if (isComboPairActive && activeCombo) {
      const comboProd = selectedProds.find((p) => p.id === activeCombo.productId);
      const comboSavings = comboProd
        ? computeComboProductSavings(activeCombo, srvPrice, comboProd.price)
        : 0;
      const regularSavings = selectedProds
        .filter((p) => !(comboSavings > 0 && p.id === activeCombo.productId))
        .reduce((sum, p) => sum + Math.round(p.price * 0.1), 0);
      const prodRawTotal = selectedProds.reduce((sum, p) => sum + p.price, 0);
      return Math.max(0, srvPrice + prodRawTotal - comboSavings - regularSavings);
    }
    const addOnDiscounted = selectedProds.reduce((sum, p) => sum + Math.round(p.price * 0.9), 0);
    return srvPrice + addOnDiscounted;
  }, [activeCombo, addOnList, isComboPairActive, selectedAddOnIds, selectedService?.price]);

  const petTypeMismatch = Boolean(
    selectedService && selectedService.petType !== 'ALL' && selectedService.petType !== petType
  );

  const handleConfirmBooking = () => {
    const { accessToken, user } = useAuthStore.getState();
    if (!accessToken || !user) {
      toast.info('Vui lòng đăng nhập để đặt lịch và thêm vào giỏ hàng.');
      const redirect = encodeURIComponent(`${window.location.pathname}${window.location.search}`);
      navigate(`${ROUTES.LOGIN}?redirect=${redirect}`);
      return;
    }
    if (!selectedBranch || !selectedService) return;
    if (!selectedBranch.servicesAvailable.includes(selectedService.id)) {
      toast.error('Chi nhánh này hiện chưa hỗ trợ dịch vụ vừa chọn. Vui lòng đổi chi nhánh hoặc dịch vụ.');
      return;
    }
    if (!selectedSlot) {
      toast.error('Vui lòng chọn khung giờ trống trước khi tiếp tục.');
      return;
    }
    if (!petName.trim()) {
      toast.error('Vui lòng nhập tên thú cưng của bạn.');
      return;
    }
    const parsedWeight = Number(weightKg);
    if (!Number.isFinite(parsedWeight) || parsedWeight < 0.5 || parsedWeight > 80) {
      toast.error('Cân nặng thú cưng phải nằm trong khoảng 0.5 – 80 kg.');
      return;
    }

    const sameSlotInCart = cartItems.filter(
      (i) =>
        i.kind === 'BOOKING' &&
        i.branchId === selectedBranch.id &&
        i.bookingDate === bookingDate &&
        i.startTime === selectedSlot.startTime
    ).length;
    if (selectedSlot.bookedCount + sameSlotInCart >= selectedSlot.capacity) {
      toast.error('Khung giờ này đã đạt số lượng đặt tối đa (bao gồm lịch đang chờ trong giỏ hàng).');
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
        weightKg: parsedWeight,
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

    let addedProductsCount = 0;
    for (const prodId of selectedAddOnIds) {
      const prod = addOnList.find((p) => p.id === prodId);
      const maxPurchasable = prod ? getPurchasableStock(prod) : 0;
      if (!prod || maxPurchasable <= 0) continue;
      const inCartQty = cartItems
        .filter((i): i is ProductCartItem => i.kind === 'PRODUCT' && i.productId === prod.id)
        .reduce((sum, i) => sum + i.quantity, 0);
      if (inCartQty >= maxPurchasable) {
        toast.info(`"${prod.name}" trong giỏ đã đạt mức tối đa khả dụng.`);
        continue;
      }
      addProduct(
        {
          productId: prod.id,
          slug: prod.slug,
          name: prod.name,
          imageUrl: prod.imageUrl,
          unitPrice: prod.price,
          quantity: 1,
          isCrossSell: true,
          comboId: isComboPairActive && prod.id === activeCombo?.productId ? activeCombo.id : undefined,
        },
        maxPurchasable
      );
      addedProductsCount += 1;
      track({
        eventName: EVENT_NAMES.CLICK_CROSS_SELL,
        entityType: 'PRODUCT',
        entityId: prod.id,
        value: prod.price,
        metadata: { source: 'booking_wizard' },
      });
    }

    toast.success(
      addedProductsCount > 0
        ? `Đã thêm lịch hẹn và ${addedProductsCount} sản phẩm mua kèm vào giỏ hàng!`
        : 'Đã thêm lịch hẹn vào giỏ hàng!'
    );
    navigate(ROUTES.CART);
  };

  return {
    branches,
    services: availableServices,
    slots,
    loadingSlots,
    crossSellProducts: addOnList,
    selectedAddOnIds,
    toggleAddOn,
    estimatedTotal,
    isComboPairActive,
    petTypeMismatch,
    branchId,
    setBranchId: (id: string) => {
      setBranchId(id);
      setSelectedSlot(null);
      const nextBranch = branches.find((b) => b.id === id);
      if (nextBranch && !nextBranch.servicesAvailable.includes(serviceId)) {
        const nextSrv = services.find((s) => nextBranch.servicesAvailable.includes(s.id));
        if (nextSrv) {
          setServiceId(nextSrv.id);
        }
      }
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
    savedPets,
    selectedPetId,
    applySavedPet,
    petName,
    setPetName: (value: string) => {
      setPetName(value);
      setSelectedPetId(null);
    },
    petType,
    setPetType,
    weightKg,
    setWeightKg,
    notes,
    setNotes,
    selectedBranch,
    selectedService,
    activeCombo,
    handleConfirmBooking,
  };
}
