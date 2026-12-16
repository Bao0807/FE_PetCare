import type { BookingStatus, OrderStatus } from '@common/constants';
import type { AdminOrderRecord, SafetyAlertItem } from '@common/types';
import { MOCK_BRANCHES } from './branches.mock';
import { MOCK_PRODUCTS } from './products.mock';
import { MOCK_SERVICES } from './services.mock';

const TIME_SLOTS = [
  ['08:30', '09:30'],
  ['09:30', '10:30'],
  ['10:30', '11:30'],
  ['13:30', '14:30'],
  ['14:30', '15:30'],
  ['15:30', '16:30'],
  ['16:30', '17:30'],
  ['18:00', '19:00'],
  ['19:00', '20:00'],
] as const;

const UTM_POOL: Array<{ source: string; weight: number }> = [
  { source: 'facebook', weight: 28 },
  { source: 'google_seo', weight: 24 },
  { source: 'tiktok', weight: 17 },
  { source: 'affiliate', weight: 13 },
  { source: 'email', weight: 10 },
  { source: 'direct', weight: 8 },
];

const CUSTOMER_NAMES = [
  'Nguyễn Minh Anh',
  'Trần Thu Hà',
  'Lê Hoàng Nam',
  'Phạm Ngọc Linh',
  'Võ Quốc Bảo',
  'Đặng Thảo Vy',
  'Bùi Gia Huy',
  'Đỗ Khánh Chi',
  'Huỳnh Tuấn Kiệt',
  'Ngô Phương Anh',
  'Dương Đức Trọng',
  'Phan Mỹ Duyên',
  'Trịnh Quang Vinh',
  'Lý Thanh Trúc',
  'Mai Hải Đăng',
  'Hoàng Yến Nhi',
  'Vũ Tiến Đạt',
  'Tô Ngọc Hân',
  'Châu Minh Quân',
  'Lâm Bảo Ngọc',
];

const PET_NAMES = [
  'Mochi', 'Bông', 'Cà Phê', 'Bơ', 'Milo', 'Sữa', 'Bánh Mì', 'Kẹo',
  'Mun', 'Cam', 'Tôm', 'Gấu', 'Choco', 'Nấm', 'Bim', 'Pudding',
];

const REF_CODES = ['PET_MINH99', 'PET_HA2026', 'PET_NAM88', 'PET_LINH77', 'PET_VY55'];

// Deterministic PRNG (Mulberry32) so seed dataset is 100% reproducible
function createRng(seed: number) {
  let a = seed;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeightedUtm(r: number): string {
  let acc = 0;
  const target = r * 100;
  for (const item of UTM_POOL) {
    acc += item.weight;
    if (target <= acc) return item.source;
  }
  return 'direct';
}

function pickPeakSlotIndex(r: number): number {
  // Strong peak demand at 09:30, 14:30, 16:30 vs quieter early/late hours
  const weights = [6, 18, 13, 8, 17, 12, 16, 6, 4];
  let acc = 0;
  const target = r * 100;
  for (let i = 0; i < weights.length; i += 1) {
    acc += weights[i];
    if (target <= acc) return i;
  }
  return 1;
}

export const ANALYTICS_TIME_SLOTS = TIME_SLOTS.map(([start]) => start);

let cachedHistoricalOrders: AdminOrderRecord[] | null = null;

/**
 * Generates 360 deterministic O2O orders across 6 months (07/2026 -> 12/2026)
 * with realistic growth, returning customer cohorts (for CLV), cross-sell orders (~36%),
 * peak branch/time-slot utilization, and operational anomalies (for safety monitoring).
 */
export function getHistoricalSeedOrders(): AdminOrderRecord[] {
  if (cachedHistoricalOrders) return cachedHistoricalOrders;

  const rand = createRng(20261214);
  const months = [
    { year: 2026, month: 7, count: 44, maxDay: 31 },
    { year: 2026, month: 8, count: 52, maxDay: 31 },
    { year: 2026, month: 9, count: 58, maxDay: 30 },
    { year: 2026, month: 10, count: 64, maxDay: 31 },
    { year: 2026, month: 11, count: 72, maxDay: 30 },
    { year: 2026, month: 12, count: 38, maxDay: 14 },
  ];

  // Build 135 customers with varied repeat propensity for CLV tiers
  const customerPool = Array.from({ length: 135 }, (_, idx) => {
    const baseName = CUSTOMER_NAMES[idx % CUSTOMER_NAMES.length];
    const suffix = idx >= CUSTOMER_NAMES.length ? ` ${Math.floor(idx / CUSTOMER_NAMES.length) + 1}` : '';
    const phoneMid = String(1000 + ((idx * 17) % 8999));
    const phoneEnd = String(100 + ((idx * 31) % 899));
    // First 12 are VIP repeaters, next 28 are loyal, next 45 returning, rest one-timers
    const weight = idx < 12 ? 9 : idx < 40 ? 5 : idx < 85 ? 2.5 : 1;
    return {
      customerId: `cust_${String(idx + 1).padStart(3, '0')}`,
      name: `${baseName}${suffix}`,
      email: `khach${idx + 1}@petcare.vn`,
      phone: `09${(idx % 9) + 1}${phoneMid}${phoneEnd}`,
      weight,
    };
  });
  const totalCustomerWeight = customerPool.reduce((s, c) => s + c.weight, 0);

  const pickCustomer = () => {
    let target = rand() * totalCustomerWeight;
    for (const c of customerPool) {
      target -= c.weight;
      if (target <= 0) return c;
    }
    return customerPool[0];
  };

  // Branch demand distribution (Q1 busiest, then PN, TD, CG)
  const branchWeights = [33, 25, 22, 20];
  const pickBranch = () => {
    let target = rand() * 100;
    for (let i = 0; i < MOCK_BRANCHES.length; i += 1) {
      target -= branchWeights[i];
      if (target <= 0) return MOCK_BRANCHES[i];
    }
    return MOCK_BRANCHES[0];
  };

  const orders: AdminOrderRecord[] = [];
  let seq = 1000;

  for (const m of months) {
    for (let i = 0; i < m.count; i += 1) {
      seq += 1;
      const day = Math.max(1, Math.min(m.maxDay, Math.floor(rand() * m.maxDay) + 1));
      const hour = 8 + Math.floor(rand() * 12);
      const minute = Math.floor(rand() * 60);
      const isoDate = `${m.year}-${String(m.month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const createdAt = `${isoDate}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+07:00`;

      const customer = pickCustomer();
      const branch = pickBranch();
      const utmSource = pickWeightedUtm(rand());
      const refCode = utmSource === 'affiliate' ? REF_CODES[Math.floor(rand() * REF_CODES.length)] : undefined;

      // Segment mix: 36% Cross-sell, 35% Booking-only, 29% Product-only
      const segRoll = rand();
      const hasBooking = segRoll < 0.71;
      const hasProduct = segRoll >= 0.35;

      const orderCode = `PC${String(m.month).padStart(2, '0')}${String(seq).slice(-4)}`;
      const orderId = `ord_hist_${seq}`;

      // Status distribution (realistic: mostly COMPLETED/PAID, small failed/cancelled/pending)
      const statusRoll = rand();
      let status: OrderStatus = 'COMPLETED';
      if (m.month === 12 && day >= 12) {
        if (statusRoll < 0.16) status = 'PENDING_PAYMENT';
        else if (statusRoll < 0.42) status = 'PROCESSING';
        else if (statusRoll < 0.72) status = 'PAID';
        else if (statusRoll < 0.9) status = 'COMPLETED';
        else if (statusRoll < 0.96) status = 'CANCELLED';
        else status = 'FAILED';
      } else {
        if (statusRoll < 0.76) status = 'COMPLETED';
        else if (statusRoll < 0.88) status = 'PAID';
        else if (statusRoll < 0.94) status = 'CANCELLED';
        else status = 'FAILED';
      }

      const bookingStatus: BookingStatus =
        status === 'COMPLETED'
          ? 'COMPLETED'
          : status === 'CANCELLED' || status === 'FAILED'
            ? 'CANCELLED'
            : status === 'PROCESSING'
              ? 'IN_SERVICE'
              : status === 'PAID' && m.month === 12 && day === 14
                ? 'CHECKED_IN'
                : 'CONFIRMED';

      const bookings: AdminOrderRecord['bookings'] = [];
      let bookingSubtotal = 0;

      if (hasBooking) {
        const availableIds = branch.servicesAvailable;
        const serviceCandidates = MOCK_SERVICES.filter((s) => availableIds.includes(s.id));
        const srv =
          serviceCandidates[Math.floor(rand() * serviceCandidates.length)] ?? MOCK_SERVICES[0];
        const [startTime, endTime] = TIME_SLOTS[pickPeakSlotIndex(rand())];
        const petName = PET_NAMES[Math.floor(rand() * PET_NAMES.length)];

        bookingSubtotal = srv.price;
        bookings.push({
          bookingId: `bk_hist_${seq}`,
          serviceName: srv.name,
          branchName: branch.name,
          bookingDate: isoDate,
          startTime,
          endTime,
          petName,
          status: bookingStatus,
          qrToken: `PETCARE-QR|${orderCode}|${branch.id}|${isoDate}|${startTime}`,
        });
      }

      const productItems: AdminOrderRecord['productItems'] = [];
      let productSubtotal = 0;

      if (hasProduct) {
        const itemCount = rand() < 0.65 ? 1 : 2;
        const usedIds = new Set<string>();
        for (let pIdx = 0; pIdx < itemCount; pIdx += 1) {
          const prod = MOCK_PRODUCTS[Math.floor(rand() * Math.min(20, MOCK_PRODUCTS.length))];
          if (usedIds.has(prod.id)) continue;
          usedIds.add(prod.id);
          const qty = rand() < 0.78 ? 1 : 2;
          productSubtotal += prod.price * qty;
          productItems.push({
            productId: prod.id,
            name: prod.name,
            quantity: qty,
            unitPrice: prod.price,
          });
        }
      }

      const subtotal = bookingSubtotal + productSubtotal;
      const crossSellSavings = hasBooking && hasProduct ? Math.round(productSubtotal * 0.1) : 0;
      const usedVoucher = rand() < 0.28 && subtotal >= 200000;
      const voucherCode = usedVoucher
        ? subtotal >= 450000
          ? 'COMBO50K'
          : subtotal >= 300000
            ? 'PETCARE15'
            : 'NEWPET30K'
        : undefined;
      const voucherDiscount =
        voucherCode === 'COMBO50K'
          ? 50000
          : voucherCode === 'PETCARE15'
            ? Math.min(100000, Math.round(subtotal * 0.15))
            : voucherCode === 'NEWPET30K'
              ? 30000
              : 0;
      const discountAmount = crossSellSavings + voucherDiscount;
      const deliveryMethod = hasBooking
        ? 'PICKUP_AT_BRANCH'
        : rand() < 0.78
          ? 'HOME_DELIVERY'
          : 'PICKUP_AT_BRANCH';
      const shippingFee =
        hasProduct && deliveryMethod === 'HOME_DELIVERY' && productSubtotal < 499000 ? 25000 : 0;
      const totalAmount = Math.max(0, subtotal - discountAmount + shippingFee);
      const paymentMethod = rand() < 0.72 ? 'VNPAY' : 'PAY_AT_STORE';

      orders.push({
        orderId,
        orderCode,
        createdAt,
        status,
        subtotal,
        discountAmount,
        shippingFee,
        totalAmount,
        deliveryMethod,
        paymentMethod,
        voucherCode,
        utmSource,
        refCode,
        productItems,
        bookings,
        customerId: customer.customerId,
        customerName: customer.name,
        customerEmail: customer.email,
        customerPhone: customer.phone,
        branchId: branch.id,
        branchName: branch.name,
        isHistoricalSeed: true,
      });
    }
  }

  // Sort newest first
  orders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  cachedHistoricalOrders = orders;
  return orders;
}

export const MOCK_SAFETY_ALERTS: SafetyAlertItem[] = [
  {
    id: 'al_04',
    timestamp: '2026-12-14T11:42:00+07:00',
    severity: 'danger',
    category: 'CANCEL',
    branchId: 'br_pn',
    title: 'Chi nhánh Phú Nhuận có 3 lịch hủy sát giờ (< 2 tiếng)',
    detail: 'Nên gọi xác nhận sớm các lịch còn lại trong ngày; hệ thống đã tự mở lại 3 khung giờ trống.',
  },
  {
    id: 'al_03',
    timestamp: '2026-12-14T09:18:00+07:00',
    severity: 'warning',
    category: 'AUTH',
    branchId: 'br_q1',
    title: 'Tài khoản nhân viên Q.1 nhập sai mật khẩu 5 lần',
    detail: 'Tài khoản staff.q1@petcare.vn đã tạm khóa 15 phút để bảo vệ quyền check-in tại quầy.',
  },
  {
    id: 'al_01',
    timestamp: '2026-12-13T19:05:00+07:00',
    severity: 'neutral',
    category: 'CLICK_FRAUD',
    title: 'Chặn 18 lượt bấm trùng lặp trên link CTV PET_MINH99',
    detail: 'Phát hiện bấm lặp bất thường trong 45 giây — đã tự động loại khỏi doanh thu tính hoa hồng.',
  },
  {
    id: 'al_02',
    timestamp: '2026-12-12T16:22:00+07:00',
    severity: 'neutral',
    category: 'PAYMENT',
    branchId: 'br_q1',
    title: 'Khách hủy xác thực OTP trên đơn VNPay #PC121349',
    detail: 'Giao dịch chưa trừ tiền và hệ thống đã hoàn khung giờ 10:30 tại PetCare Q.1 về trạng thái trống.',
  },
  {
    id: 'al_05',
    timestamp: '2026-12-10T14:11:00+07:00',
    severity: 'neutral',
    category: 'PAYMENT',
    title: 'Đối soát 38 giao dịch VNPay nửa đầu tháng 12 khớp 100%',
    detail: 'Toàn bộ số tiền giữa cổng thanh toán và đơn hàng trên hệ thống đã khớp hoàn toàn.',
  },
];
