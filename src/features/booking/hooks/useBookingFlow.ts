'use client';

import { saleRefresh } from '@common/utils/discount';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate, useSearchParams } from '@lib/router-compat';
import { toast } from 'sonner';
import { EVENT_NAMES, ROUTES, STORAGE_KEYS } from '@common/constants';
import { useTrackEvent } from '@common/hooks';
import type { PetProfile, ProductCartItem, TimeSlot } from '@common/types';
import {
  addMinutesToTime,
  computeComboProductSavings,
  getPurchasableStock,
  getTodayIsoDate,
  isOvernightService,
  slotFitsBeforeClosing,
} from '@common/utils';
import { authService } from '@services/auth.service';
import { branchService } from '@services/branch.service';
import { catalogService } from '@services/catalog.service';
import { useAuthStore } from '@stores/auth.store';
import { useCartStore } from '@stores/cart.store';

const DRAFT_TTL_MS = 30 * 60 * 1000; // 30 minutes

interface BookingDraft {
  searchKey: string;
  branchId: string;
  serviceId: string;
  bookingDate: string;
  selectedSlotStartTime: string | null;
  selectedAddOnIds: string[];
  petName: string;
  petType: 'DOG' | 'CAT';
  petTypeTouchedByUser: boolean;
  weightKg: string;
  notes: string;
  savedAt: number;
}

function readBookingDraft(searchKey: string): BookingDraft | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEYS.BOOKING_DRAFT);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BookingDraft>;
    if (
      !parsed ||
      parsed.searchKey !== searchKey ||
      typeof parsed.savedAt !== 'number' ||
      Date.now() - parsed.savedAt > DRAFT_TTL_MS
    ) {
      return null;
    }
    const today = getTodayIsoDate();
    const safeDate =
      typeof parsed.bookingDate === 'string' && parsed.bookingDate >= today
        ? parsed.bookingDate
        : today;
    return {
      searchKey,
      branchId: typeof parsed.branchId === 'string' ? parsed.branchId : '',
      serviceId: typeof parsed.serviceId === 'string' ? parsed.serviceId : '',
      bookingDate: safeDate,
      selectedSlotStartTime:
        typeof parsed.selectedSlotStartTime === 'string' ? parsed.selectedSlotStartTime : null,
      selectedAddOnIds: Array.isArray(parsed.selectedAddOnIds)
        ? parsed.selectedAddOnIds.filter((x): x is string => typeof x === 'string')
        : [],
      petName: typeof parsed.petName === 'string' ? parsed.petName : '',
      petType: parsed.petType === 'CAT' ? 'CAT' : 'DOG',
      petTypeTouchedByUser: Boolean(parsed.petTypeTouchedByUser),
      weightKg: typeof parsed.weightKg === 'string' && parsed.weightKg ? parsed.weightKg : '5',
      notes: typeof parsed.notes === 'string' ? parsed.notes : '',
      savedAt: parsed.savedAt,
    };
  } catch {
    return null;
  }
}

function writeBookingDraft(draft: BookingDraft): void {
  try {
    sessionStorage.setItem(STORAGE_KEYS.BOOKING_DRAFT, JSON.stringify(draft));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

function clearBookingDraft(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEYS.BOOKING_DRAFT);
  } catch {
    // Ignore storage errors
  }
}

export function useBookingFlow() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const track = useTrackEvent();
  const user = useAuthStore((s) => s.user);
  const cartItems = useCartStore((s) => s.items);
  const addBooking = useCartStore((s) => s.addBooking);
  const addProduct = useCartStore((s) => s.addProduct);

  const searchKey = location.search || '';
  const comboId = searchParams.get('comboId') || '';
  const petIdParam = searchParams.get('petId') || '';
  const urlServiceId = searchParams.get('serviceId') || '';
  const urlBranchId = searchParams.get('branchId') || '';

  const restoredFromDraftRef = useRef(false);
  const draftLoadedKeyRef = useRef<string | null>(null);
  const comboAppliedRef = useRef<string | null>(null);
  const petAppliedRef = useRef<string | null>(null);
  const lastValidatedKeyRef = useRef<string | null>(null);
  const petTypeTouchedRef = useRef(false);
  const pendingRestoreSlotStartRef = useRef<string | null>(null);

  const [branchId, setBranchId] = useState(urlBranchId);
  const [serviceId, setServiceId] = useState(urlServiceId);
  const [bookingDate, setBookingDate] = useState(() => getTodayIsoDate());
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);
  const [selectedAddOnIds, setSelectedAddOnIds] = useState<string[]>([]);
  const [selectedPetId, setSelectedPetId] = useState<string | null>(null);
  const [petName, setPetName] = useState('');
  const [petType, setPetType] = useState<'DOG' | 'CAT'>('DOG');
  const [weightKg, setWeightKg] = useState('5');
  const [notes, setNotes] = useState('');

  // Hydrate saved draft and URL deep-link params strictly on client to avoid SSR hydration mismatch
  useEffect(() => {
    if (draftLoadedKeyRef.current === searchKey) return;
    draftLoadedKeyRef.current = searchKey;
    const draft = readBookingDraft(searchKey);
    if (draft) {
      restoredFromDraftRef.current = true;
      comboAppliedRef.current = '__RESTORED__';
      petTypeTouchedRef.current = Boolean(draft.petTypeTouchedByUser);
      pendingRestoreSlotStartRef.current = draft.selectedSlotStartTime;
      if (draft.branchId) setBranchId(draft.branchId);
      if (draft.serviceId) setServiceId(draft.serviceId);
      if (draft.bookingDate) setBookingDate(draft.bookingDate);
      setSelectedAddOnIds(draft.selectedAddOnIds);
      setPetName(draft.petName);
      setPetType(draft.petType);
      setWeightKg(draft.weightKg);
      setNotes(draft.notes);
    } else {
      restoredFromDraftRef.current = false;
      if (urlBranchId) setBranchId(urlBranchId);
      if (urlServiceId) setServiceId(urlServiceId);
    }
    lastValidatedKeyRef.current = null;
  }, [searchKey, urlBranchId, urlServiceId]);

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

  const hasResolvedBranch = Boolean(branchId && branches.some((b) => b.id === branchId));
  const hasResolvedService = Boolean(serviceId && services.some((s) => s.id === serviceId));

  const { data: rawSlots = [], isLoading: loadingSlots } = useQuery({
    queryKey: ['time-slots', branchId, serviceId, bookingDate],
    queryFn: () => branchService.getTimeSlots(branchId, serviceId, bookingDate),
    enabled: Boolean(hasResolvedBranch && hasResolvedService && bookingDate),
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
    refetchInterval: q => saleRefresh(q.state.data?.items),
    staleTime: 0, refetchOnWindowFocus: true,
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

  // Apply service duration vs branch closing-time guard uniformly across live API & mock mode (PC-01)
  const slots = useMemo(() => {
    return rawSlots.map((slot) => {
      const fitsClosing =
        !slot.exceedsClosingTime &&
        slotFitsBeforeClosing(
          slot.startTime,
          selectedService?.durationMinutes,
          selectedService?.category,
          selectedBranch?.openHours
        );
      const estimatedEndTime =
        slot.estimatedEndTime !== undefined
          ? slot.estimatedEndTime
          : selectedService &&
              !isOvernightService(selectedService.durationMinutes, selectedService.category)
            ? addMinutesToTime(slot.startTime, selectedService.durationMinutes)
            : null;
      return {
        ...slot,
        exceedsClosingTime: !fitsClosing,
        available: slot.available && fitsClosing,
        estimatedEndTime,
      };
    });
  }, [rawSlots, selectedBranch?.openHours, selectedService]);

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
    petTypeTouchedRef.current = true;
    const cleanWeight = Number.isFinite(pet.weightKg) ? Number(pet.weightKg.toFixed(2)) : 5;
    setWeightKg(String(cleanWeight));
    setNotes(pet.notes ?? '');
  };

  useEffect(() => {
    if (!petIdParam || petAppliedRef.current === petIdParam || savedPets.length === 0) return;
    const matched = savedPets.find((p) => p.id === petIdParam);
    if (!matched) return;
    petAppliedRef.current = petIdParam;
    applySavedPet(matched);
  }, [petIdParam, savedPets]);

  // Auto-sync pet species to match species-specific services like cat-only or dog-only spa (PC-03)
  useEffect(() => {
    if (!selectedService || selectedPetId || petTypeTouchedRef.current) return;
    if (selectedService.petType === 'CAT' && petType !== 'CAT') {
      setPetType('CAT');
    } else if (selectedService.petType === 'DOG' && petType !== 'DOG') {
      setPetType('DOG');
    }
  }, [petType, selectedPetId, selectedService]);

  useEffect(() => {
    if (branches.length === 0 || services.length === 0) return;
    const validationKey = `${searchKey}|${branches.length}|${services.length}`;
    if (lastValidatedKeyRef.current === validationKey) return;
    lastValidatedKeyRef.current = validationKey;

    const preferredBranchKey = restoredFromDraftRef.current
      ? branchId || urlBranchId
      : urlBranchId || branchId;
    const preferredServiceKey = restoredFromDraftRef.current
      ? serviceId || urlServiceId
      : urlServiceId || serviceId;

    const targetBranch =
      branches.find((b) => b.id === preferredBranchKey || (b as { code?: string }).code === preferredBranchKey) ??
      branches[0];
    const targetService =
      services.find((s) => s.id === preferredServiceKey || (s as { code?: string }).code === preferredServiceKey) ??
      services[0];

    let finalBranch = targetBranch;
    let finalService = targetService;

    if (finalService && finalBranch && !finalBranch.servicesAvailable.includes(finalService.id)) {
      const requestedExplicitService =
        Boolean(urlServiceId && (finalService.id === urlServiceId || (finalService as { code?: string }).code === urlServiceId)) ||
        restoredFromDraftRef.current;
      if (requestedExplicitService) {
        const compatibleBranch = branches.find((b) =>
          b.servicesAvailable.includes(finalService.id)
        );
        if (compatibleBranch) {
          finalBranch = compatibleBranch;
          setSelectedSlot(null);
        }
      } else {
        const fallbackSrv = services.find((s) => finalBranch.servicesAvailable.includes(s.id));
        if (fallbackSrv) {
          finalService = fallbackSrv;
        }
      }
    }

    if (finalBranch && branchId !== finalBranch.id) {
      setBranchId(finalBranch.id);
    }
    if (finalService && serviceId !== finalService.id) {
      setServiceId(finalService.id);
    }
  }, [branchId, branches, searchKey, serviceId, services, urlBranchId, urlServiceId]);

  useEffect(() => {
    if (
      !activeCombo ||
      comboAppliedRef.current === '__RESTORED__' ||
      comboAppliedRef.current === activeCombo.id ||
      branches.length === 0 ||
      !crossSellProducts
    ) {
      return;
    }
    comboAppliedRef.current = activeCombo.id;
    setServiceId(activeCombo.serviceId);
    setSelectedSlot(null);

    const currentBr = branches.find((b) => b.id === branchId) ?? branches[0];
    if (currentBr && !currentBr.servicesAvailable.includes(activeCombo.serviceId)) {
      const compatibleBr = branches.find((b) =>
        b.servicesAvailable.includes(activeCombo.serviceId)
      );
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

  // Restore previously chosen time slot after returning from /dang-nhap (PC-02)
  useEffect(() => {
    const targetStart = pendingRestoreSlotStartRef.current;
    if (!targetStart || loadingSlots || slots.length === 0) return;
    pendingRestoreSlotStartRef.current = null;
    const matched = slots.find((s) => s.startTime === targetStart && s.available);
    if (matched) {
      setSelectedSlot(matched);
    }
  }, [loadingSlots, slots]);

  // Clear selectedSlot if slot list updates and invalidates it (e.g. closing-time rule)
  useEffect(() => {
    if (!selectedSlot || loadingSlots || slots.length === 0) return;
    const current = slots.find((s) => s.slotId === selectedSlot.slotId);
    if (!current || !current.available) {
      setSelectedSlot(null);
    }
  }, [loadingSlots, selectedSlot, slots]);

  // Persist booking form draft continuously in sessionStorage so guest never loses progress (PC-02)
  useEffect(() => {
    const hasMeaningfulDraft = Boolean(
      petName.trim() ||
        notes.trim() ||
        selectedSlot ||
        pendingRestoreSlotStartRef.current ||
        bookingDate !== getTodayIsoDate() ||
        restoredFromDraftRef.current ||
        (activeCombo && selectedService && selectedService.id !== activeCombo.serviceId)
    );
    if (!hasMeaningfulDraft) return;
    writeBookingDraft({
      searchKey,
      branchId,
      serviceId,
      bookingDate,
      selectedSlotStartTime: selectedSlot?.startTime ?? pendingRestoreSlotStartRef.current,
      selectedAddOnIds,
      petName,
      petType,
      petTypeTouchedByUser: petTypeTouchedRef.current,
      weightKg,
      notes,
      savedAt: Date.now(),
    });
  }, [
    activeCombo,
    bookingDate,
    branchId,
    notes,
    petName,
    petType,
    searchKey,
    selectedAddOnIds,
    selectedService,
    selectedSlot,
    serviceId,
    weightKg,
  ]);

  const handleSelectSlot = (slot: TimeSlot) => {
    pendingRestoreSlotStartRef.current = null;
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

  const comboLostDueToServiceChange = Boolean(
    activeCombo && selectedService && selectedService.id !== activeCombo.serviceId
  );

  const estimatedTotal = useMemo(() => {
    const srvPrice = selectedService?.price ?? 0;
    const selectedProds = addOnList.filter(
      (p) => selectedAddOnIds.includes(p.id) && getPurchasableStock(p) > 0
    );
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

  const restoreComboService = () => {
    if (!activeCombo) return;
    setServiceId(activeCombo.serviceId);
    setSelectedSlot(null);
    pendingRestoreSlotStartRef.current = null;
    const currentBr = branches.find((b) => b.id === branchId) ?? branches[0];
    if (currentBr && !currentBr.servicesAvailable.includes(activeCombo.serviceId)) {
      const compatibleBr = branches.find((b) =>
        b.servicesAvailable.includes(activeCombo.serviceId)
      );
      if (compatibleBr) {
        setBranchId(compatibleBr.id);
      }
    }
    const comboProd = crossSellProducts?.items.find((p) => p.id === activeCombo.productId);
    if (comboProd && getPurchasableStock(comboProd) > 0) {
      setSelectedAddOnIds((prev) =>
        prev.includes(activeCombo.productId) ? prev : [activeCombo.productId, ...prev]
      );
    }
    toast.success(`Đã khôi phục dịch vụ và ưu đãi gói "${activeCombo.name}".`);
  };

  const handleConfirmBooking = () => {
    const { accessToken, user: currentUser } = useAuthStore.getState();
    if (!accessToken || !currentUser) {
      writeBookingDraft({
        searchKey,
        branchId,
        serviceId,
        bookingDate,
        selectedSlotStartTime: selectedSlot?.startTime ?? pendingRestoreSlotStartRef.current,
        selectedAddOnIds,
        petName,
        petType,
        petTypeTouchedByUser: petTypeTouchedRef.current,
        weightKg,
        notes,
        savedAt: Date.now(),
      });
      toast.info('Vui lòng đăng nhập để đặt lịch. Thông tin bạn đã điền được lưu tạm tự động.');
      const redirect = encodeURIComponent(`${window.location.pathname}${window.location.search}`);
      navigate(`${ROUTES.LOGIN}?redirect=${redirect}`);
      return;
    }
    if (!selectedBranch || !selectedService) return;
    if (!selectedBranch.servicesAvailable.includes(selectedService.id)) {
      toast.error(
        'Chi nhánh này hiện chưa hỗ trợ dịch vụ vừa chọn. Vui lòng đổi chi nhánh hoặc dịch vụ.'
      );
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
      toast.error(
        'Khung giờ này đã đạt số lượng đặt tối đa (bao gồm lịch đang chờ trong giỏ hàng).'
      );
      return;
    }

    addBooking({
      serviceId: selectedService.id,
      serviceSlug: selectedService.slug,
      serviceName: selectedService.name,
      imageUrl: selectedService.imageObjectKey || selectedService.imageUrl,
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
          imageUrl: prod.imageObjectKey || prod.imageUrl,
          unitPrice: prod.price,
          quantity: 1,
          isCrossSell: true,
          comboId:
            isComboPairActive && prod.id === activeCombo?.productId ? activeCombo.id : undefined,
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

    clearBookingDraft();
    toast.success(
      addedProductsCount > 0
        ? `Đã thêm lịch hẹn và ${addedProductsCount} sản phẩm mua kèm vào giỏ hàng!`
        : 'Đã thêm lịch hẹn vào giỏ hàng!'
    );
    navigate(ROUTES.CART);
  };

  return {
    isAuthenticated: Boolean(user),
    branches,
    services: availableServices,
    slots,
    loadingSlots,
    crossSellProducts: addOnList,
    selectedAddOnIds,
    toggleAddOn,
    estimatedTotal,
    isComboPairActive,
    comboLostDueToServiceChange,
    restoreComboService,
    petTypeMismatch,
    branchId,
    setBranchId: (id: string) => {
      setBranchId(id);
      setSelectedSlot(null);
      pendingRestoreSlotStartRef.current = null;
      const nextBranch = branches.find((b) => b.id === id);
      if (nextBranch && !nextBranch.servicesAvailable.includes(serviceId)) {
        const nextSrv = services.find((s) => nextBranch.servicesAvailable.includes(s.id));
        if (nextSrv) {
          if (activeCombo && serviceId === activeCombo.serviceId && nextSrv.id !== activeCombo.serviceId) {
            toast.warning(
              `Chi nhánh mới chưa có dịch vụ trong gói "${activeCombo.name}" — ưu đãi combo tạm hủy và sản phẩm mua kèm chuyển sang giảm 10%.`
            );
          }
          setServiceId(nextSrv.id);
        }
      }
    },
    serviceId,
    setServiceId: (id: string) => {
      if (activeCombo && serviceId === activeCombo.serviceId && id !== activeCombo.serviceId) {
        toast.warning(
          `Đổi dịch vụ sẽ bỏ ưu đãi gói "${activeCombo.name}". Sản phẩm mua kèm chuyển sang giảm 10%.`
        );
      }
      setServiceId(id);
      setSelectedSlot(null);
      pendingRestoreSlotStartRef.current = null;
    },
    bookingDate,
    setBookingDate: (date: string) => {
      setBookingDate(date);
      setSelectedSlot(null);
      pendingRestoreSlotStartRef.current = null;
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
    setPetType: (next: 'DOG' | 'CAT') => {
      petTypeTouchedRef.current = true;
      setPetType(next);
    },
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
