import { API_ENDPOINTS, ROUTES } from '@common/constants';
import type {
  AdminOrderRecord,
  CartItem,
  CheckoutPayload,
  CheckoutResponse,
  OrderRecord,
  VoucherRule,
  VoucherValidationResult,
} from '@common/types';
import {
  calculateCartTotals,
  formatDateVi,
  getStoredAuthUser,
  getTodayIsoDate,
} from '@common/utils';
import { apiRequest, USE_MOCK } from '@lib/apiClient';
import { mockAdminStore } from '@mocks/adminStore.mock';
import { buildMockTimeSlots } from '@mocks/branches.mock';
import { MOCK_COMBOS } from '@mocks/combos.mock';
import { notificationService } from './notification.service';

const delay = (ms = 200) => new Promise((r) => setTimeout(r, ms));

function isVoucherExpired(rule: VoucherRule): boolean {
  if (!rule.expiresAt) return false;
  return rule.expiresAt < getTodayIsoDate();
}

function aggregateProductQuantities(
  productItems: Array<{ productId: string; quantity: number }>
): Map<string, number> {
  const map = new Map<string, number>();
  for (const item of productItems) {
    map.set(item.productId, (map.get(item.productId) ?? 0) + item.quantity);
  }
  return map;
}

function deductProductStock(productItems: Array<{ productId: string; quantity: number }>): void {
  if (productItems.length === 0) return;
  const qtyMap = aggregateProductQuantities(productItems);
  const currentProducts = mockAdminStore.getProducts();
  for (const [productId, reqQty] of qtyMap.entries()) {
    const prod = currentProducts.find((p) => p.id === productId);
    if (!prod) {
      throw new Error('Một sản phẩm trong đơn không còn tồn tại trong hệ thống.');
    }
    if (prod.stock < reqQty) {
      throw new Error(`Sản phẩm "${prod.name}" chỉ còn ${prod.stock} sản phẩm trong kho.`);
    }
  }
  const nextProducts = currentProducts.map((p) => {
    const qty = qtyMap.get(p.id);
    return qty ? { ...p, stock: Math.max(0, p.stock - qty) } : p;
  });
  mockAdminStore.saveProducts(nextProducts);
}

export function restoreProductStock(productItems: Array<{ productId: string; quantity: number }>): void {
  if (productItems.length === 0) return;
  const qtyMap = aggregateProductQuantities(productItems);
  const currentProducts = mockAdminStore.getProducts();
  const nextProducts = currentProducts.map((p) => {
    const qty = qtyMap.get(p.id);
    return qty ? { ...p, stock: p.stock + qty } : p;
  });
  mockAdminStore.saveProducts(nextProducts);
}

function incrementVoucherUsage(code?: string): void {
  if (!code) return;
  const normalized = code.trim().toUpperCase();
  const list = mockAdminStore.getVouchers();
  const next = list.map((v) =>
    v.code === normalized ? { ...v, usageCount: v.usageCount + 1 } : v
  );
  mockAdminStore.saveVouchers(next);
}

function pushOrderConfirmationNotification(record: AdminOrderRecord): void {
  if (record.bookings.length > 0) {
    const firstBk = record.bookings[0];
    notificationService.pushNotification({
      userId: record.customerId,
      category: 'BOOKING',
      tone: 'success',
      title: `Đã xác nhận lịch hẹn #${record.orderCode}`,
      message: `${firstBk.serviceName} cho bé ${firstBk.petName} lúc ${firstBk.startTime} ngày ${formatDateVi(firstBk.bookingDate)} tại ${firstBk.branchName}.`,
      actionPath: ROUTES.ACCOUNT_BOOKINGS,
      orderCode: record.orderCode,
      bookingId: firstBk.bookingId,
      dedupeKey: `order_confirmed_${record.orderId}`,
    });
  } else {
    const isVnpay = (record.paymentMethod ?? 'VNPAY') === 'VNPAY';
    notificationService.pushNotification({
      userId: record.customerId,
      category: 'ORDER',
      tone: isVnpay ? 'success' : 'info',
      title: isVnpay
        ? `Thanh toán đơn hàng #${record.orderCode} thành công`
        : `Đã tiếp nhận đơn hàng #${record.orderCode}`,
      message: isVnpay
        ? `Đơn hàng gồm ${record.productItems.length} sản phẩm đã được thanh toán qua VNPay và đang chuẩn bị.`
        : `Đơn hàng gồm ${record.productItems.length} sản phẩm đang được cửa hàng chuẩn bị.`,
      actionPath: ROUTES.ACCOUNT_ORDERS,
      orderCode: record.orderCode,
      dedupeKey: `order_confirmed_${record.orderId}`,
    });
  }
}

export interface CheckInResult {
  valid: boolean;
  message: string;
  bookingId?: string;
  orderCode?: string;
  status?: string;
  petName?: string;
  serviceName?: string;
  branchName?: string;
  bookingDate?: string;
  startTime?: string;
  endTime?: string;
  checkedInAt?: string;
  checkedInByStaffId?: string;
}

export const orderService = {
  async getAvailableVouchers(): Promise<VoucherRule[]> {
    if (!USE_MOCK) {
      return apiRequest<VoucherRule[]>(API_ENDPOINTS.ORDERS.VOUCHERS);
    }
    await delay(80);
    return mockAdminStore.getVouchers().filter((v) => v.active && !isVoucherExpired(v));
  },

  async validateVoucher(code: string, subtotal: number, hasOtherDiscount = false): Promise<VoucherValidationResult> {
    const normalized = code.trim().toUpperCase();
    if (!USE_MOCK) {
      return apiRequest<VoucherValidationResult>(API_ENDPOINTS.ORDERS.VALIDATE_VOUCHER, {
        method: 'POST',
        body: JSON.stringify({ code: normalized, subtotal, hasOtherDiscount }),
      });
    }

    await delay(150);
    const rule = mockAdminStore.getVouchers().find((v) => v.code === normalized && v.active);
    if (!rule || isVoucherExpired(rule)) {
      return {
        valid: false,
        code: normalized,
        discountAmount: 0,
        description: '',
        message: 'Mã giảm giá không tồn tại hoặc đã hết hạn.',
      };
    }

    if (subtotal < rule.minSubtotal) {
      return {
        valid: false,
        code: normalized,
        discountAmount: 0,
        description: rule.description,
        message: `Đơn tối thiểu ${rule.minSubtotal.toLocaleString('vi-VN')}₫ để áp dụng mã ${rule.code}.`,
      };
    }

    const rawDiscount = rule.flatDiscount
      ? rule.flatDiscount
      : Math.min(
          Math.round((subtotal * (rule.discountPercent ?? 0)) / 100),
          rule.maxDiscount ?? Number.MAX_SAFE_INTEGER
        );
    const discountAmount = Math.min(Math.max(0, rawDiscount), Math.max(0, subtotal));

    return {
      valid: true,
      code: rule.code,
      discountAmount,
      description: rule.description,
      message: `Áp dụng thành công mã ${rule.code}!`,
    };
  },

  async checkout(payload: CheckoutPayload): Promise<CheckoutResponse> {
    if (!USE_MOCK) {
      return apiRequest<CheckoutResponse>(API_ENDPOINTS.ORDERS.CHECKOUT, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }

    await delay(300);
    if (payload.productItems.length === 0 && payload.bookingItems.length === 0) {
      throw new Error('Giỏ hàng đang trống, không thể tạo đơn hàng.');
    }

    const nowMs = Date.now();
    const orderId = `ord_${nowMs}`;
    const orderCode = `PC${String(nowMs).slice(-6)}`;
    const currentUser = getStoredAuthUser();

    const allProducts = mockAdminStore.getProducts();
    const allServices = mockAdminStore.getServices();
    const allBranches = mockAdminStore.getBranches();
    const allOrders = mockAdminStore.getAllOrders();

    // Verify aggregated stock & live product existence before creating order
    const qtyByProduct = aggregateProductQuantities(payload.productItems);
    for (const [productId, requestedQty] of qtyByProduct.entries()) {
      const product = allProducts.find((p) => p.id === productId);
      if (!product) {
        throw new Error('Sản phẩm trong giỏ hiện không còn kinh doanh. Vui lòng cập nhật giỏ hàng.');
      }
      if (requestedQty <= 0 || product.stock < requestedQty) {
        throw new Error(`Sản phẩm "${product.name}" hiện chỉ còn ${product.stock} sản phẩm trong kho.`);
      }
    }

    // Verify booking slot capacity & branch-service compatibility
    const slotReqCounts = new Map<string, number>();
    for (const b of payload.bookingItems) {
      const branch = allBranches.find((br) => br.id === b.branchId);
      const service = allServices.find((sv) => sv.id === b.serviceId);
      if (!branch || !service) {
        throw new Error('Thông tin chi nhánh hoặc dịch vụ đặt lịch không hợp lệ.');
      }
      if (!branch.servicesAvailable.includes(service.id)) {
        throw new Error(`Chi nhánh ${branch.name} hiện không hỗ trợ dịch vụ "${service.name}".`);
      }
      const key = `${b.branchId}|${b.bookingDate}|${b.startTime}`;
      const nextCount = (slotReqCounts.get(key) ?? 0) + 1;
      slotReqCounts.set(key, nextCount);
      const slots = buildMockTimeSlots(b.branchId, b.bookingDate, allOrders, branch.name);
      const matchedSlot = slots.find((s) => s.startTime === b.startTime);
      if (!matchedSlot || matchedSlot.isPast) {
        throw new Error(`Khung giờ ${b.startTime} ngày ${formatDateVi(b.bookingDate)} đã qua hoặc không khả dụng.`);
      }
      if (matchedSlot.bookedCount + nextCount > matchedSlot.capacity) {
        throw new Error(`Khung giờ ${b.startTime} tại ${branch.district} không đủ số chỗ trống còn lại.`);
      }
    }

    const productItems = payload.productItems.map((item) => {
      const product = allProducts.find((p) => p.id === item.productId)!;
      return {
        productId: item.productId,
        comboId: item.comboId,
        name: product.name,
        quantity: item.quantity,
        unitPrice: product.price,
      };
    });

    const bookings = payload.bookingItems.map((b, idx) => {
      const service = allServices.find((s) => s.id === b.serviceId)!;
      const branch = allBranches.find((br) => br.id === b.branchId)!;
      const bookingId = `bk_${nowMs}_${idx + 1}`;
      return {
        bookingId,
        serviceId: service.id,
        branchId: branch.id,
        unitPrice: service.price,
        serviceName: service.name,
        branchName: branch.name,
        bookingDate: b.bookingDate,
        startTime: b.startTime,
        endTime: b.endTime,
        petName: b.petInfo.petName,
        status: 'CONFIRMED' as const,
        qrToken: `PETCARE-QR|${orderCode}|${bookingId}|${b.branchId}|${b.bookingDate}|${b.startTime}`,
      };
    });

    // Reconstruct cart items from live prices to share exact pricing engine with Cart/Checkout
    const virtualCartItems: CartItem[] = [
      ...bookings.map((bk, idx) => ({
        kind: 'BOOKING' as const,
        id: bk.bookingId,
        serviceId: bk.serviceId!,
        serviceSlug: '',
        serviceName: bk.serviceName,
        imageUrl: '',
        branchId: bk.branchId!,
        branchName: bk.branchName,
        bookingDate: bk.bookingDate,
        startTime: bk.startTime,
        endTime: bk.endTime,
        unitPrice: bk.unitPrice!,
        petInfo: payload.bookingItems[idx].petInfo,
      })),
      ...payload.productItems.map((p, idx) => {
        const liveProd = allProducts.find((x) => x.id === p.productId)!;
        return {
          kind: 'PRODUCT' as const,
          id: `${p.productId}_${idx}`,
          productId: p.productId,
          slug: liveProd.slug,
          name: liveProd.name,
          imageUrl: liveProd.imageUrl,
          unitPrice: liveProd.price,
          quantity: p.quantity,
          isCrossSell: p.isCrossSell,
          comboId: p.comboId,
        };
      }),
    ];

    const preVoucherTotals = calculateCartTotals(
      virtualCartItems,
      payload.deliveryMethod,
      0,
      MOCK_COMBOS
    );
    const voucherRes = payload.voucherCode
      ? await orderService.validateVoucher(payload.voucherCode, preVoucherTotals.subtotal)
      : null;
    const rawVoucherDiscount = voucherRes?.valid ? voucherRes.discountAmount : 0;
    const finalTotals = calculateCartTotals(
      virtualCartItems,
      payload.deliveryMethod,
      rawVoucherDiscount,
      MOCK_COMBOS
    );

    const paymentMethod = payload.paymentMethod ?? 'VNPAY';
    const discountAmount = finalTotals.crossSellSavings + finalTotals.voucherDiscount;
    const firstBookingBranch = payload.bookingItems[0]
      ? allBranches.find((br) => br.id === payload.bookingItems[0].branchId)
      : payload.pickupBranchId
        ? allBranches.find((br) => br.id === payload.pickupBranchId)
        : allBranches[0];

    const record: AdminOrderRecord = {
      orderId,
      orderCode,
      createdAt: new Date(nowMs).toISOString(),
      status: paymentMethod === 'PAY_AT_STORE' ? 'PROCESSING' : 'PENDING_PAYMENT',
      subtotal: finalTotals.subtotal,
      discountAmount,
      shippingFee: finalTotals.shippingFee,
      totalAmount: finalTotals.finalTotal,
      deliveryMethod: payload.deliveryMethod,
      paymentMethod,
      shippingAddress:
        payload.deliveryMethod === 'HOME_DELIVERY'
          ? payload.shippingAddress?.trim() || undefined
          : undefined,
      voucherCode: voucherRes?.valid ? voucherRes.code : undefined,
      utmSource: payload.attribution.utmSource,
      trackingSessionId: payload.attribution.sessionId,
      refCode: payload.attribution.refCode,
      productItems,
      bookings,
      customerId: currentUser?.id,
      customerName: payload.customerName.trim(),
      customerEmail: payload.customerEmail.trim(),
      customerPhone: payload.customerPhone.trim(),
      branchId: firstBookingBranch?.id ?? 'br_q1',
      branchName: firstBookingBranch?.name ?? 'PetCare Quận 1 — Nguyễn Thị Minh Khai',
    };

    if (paymentMethod === 'PAY_AT_STORE') {
      deductProductStock(payload.productItems);
      incrementVoucherUsage(record.voucherCode);
      mockAdminStore.saveCustomerOrders([record, ...mockAdminStore.getCustomerOrders()]);
      pushOrderConfirmationNotification(record);
    } else {
      mockAdminStore.saveCustomerOrders([record, ...mockAdminStore.getCustomerOrders()]);
    }

    return {
      orderId,
      orderCode,
      totalAmount: finalTotals.finalTotal,
      vnpayPaymentUrl: `${ROUTES.VNPAY_RETURN}?vnp_ResponseCode=00&vnp_TxnRef=${orderCode}&orderId=${orderId}&method=${paymentMethod}&mock=1`,
    };
  },

  async verifyVnpayReturn(searchParams: string): Promise<{ success: boolean; order: OrderRecord | null; message: string }> {
    if (!USE_MOCK) {
      return apiRequest(`${API_ENDPOINTS.PAYMENTS.VNPAY_RETURN}${searchParams}`);
    }

    await delay(200);
    const params = new URLSearchParams(searchParams);
    const code = params.get('vnp_ResponseCode');
    const orderId = params.get('orderId');
    const txnRef = params.get('vnp_TxnRef');

    if (!orderId && !txnRef) {
      return {
        success: false,
        order: null,
        message: 'Thiếu mã giao dịch để xác minh kết quả thanh toán.',
      };
    }

    const orders = mockAdminStore.getCustomerOrders();
    const matched =
      orders.find(
        (o) =>
          (orderId && o.orderId === orderId) ||
          (txnRef && o.orderCode === txnRef)
      ) ?? null;

    if (!matched) {
      return {
        success: false,
        order: null,
        message: 'Không tìm thấy đơn hàng tương ứng trong phiên giao dịch này.',
      };
    }

    if (code === '00') {
      if (matched.status === 'CANCELLED' || matched.status === 'FAILED') {
        return {
          success: false,
          order: matched,
          message: 'Đơn hàng này đã bị hủy hoặc thanh toán thất bại trước đó.',
        };
      }

      if ((matched.paymentMethod ?? 'VNPAY') === 'VNPAY' && matched.status === 'PENDING_PAYMENT') {
        deductProductStock(matched.productItems);
        incrementVoucherUsage(matched.voucherCode);
        const paidOrder: AdminOrderRecord = { ...matched, status: 'PAID' };
        mockAdminStore.saveOrderMutation(paidOrder);
        pushOrderConfirmationNotification(paidOrder);
        return {
          success: true,
          order: paidOrder,
          message: 'Email xác nhận kèm mã QR check-in đã được gửi đến bạn.',
        };
      }

      return {
        success: true,
        order: matched,
        message:
          matched.paymentMethod === 'PAY_AT_STORE'
            ? 'Đặt lịch & xác nhận đơn thành công! Bạn sẽ thanh toán trực tiếp tại chi nhánh hoặc khi nhận hàng. Email kèm mã QR check-in đã được gửi đến bạn.'
            : 'Email xác nhận kèm mã QR check-in đã được gửi đến bạn.',
      };
    }

    if (matched.status === 'PENDING_PAYMENT') {
      const failedOrder: AdminOrderRecord = {
        ...matched,
        status: 'FAILED',
        bookings: matched.bookings.map((bk) => ({ ...bk, status: 'CANCELLED' })),
      };
      mockAdminStore.saveOrderMutation(failedOrder);
      return {
        success: false,
        order: failedOrder,
        message: 'Giao dịch thanh toán chưa hoàn tất hoặc đã bị hủy.',
      };
    }

    return {
      success: false,
      order: matched,
      message: 'Giao dịch thanh toán chưa hoàn tất hoặc đã bị hủy.',
    };
  },

  async getMyOrders(): Promise<OrderRecord[]> {
    if (!USE_MOCK) {
      return apiRequest<OrderRecord[]>(API_ENDPOINTS.ORDERS.MY_ORDERS);
    }
    await delay(140);
    const currentUser = getStoredAuthUser();
    if (!currentUser) return [];
    const normalizedEmail = currentUser.email.toLowerCase();
    return mockAdminStore.getCustomerOrders().filter((ord) => {
      if (ord.customerId) return ord.customerId === currentUser.id;
      return ord.customerEmail.toLowerCase() === normalizedEmail;
    });
  },

  async cancelMyOrder(orderId: string): Promise<OrderRecord> {
    if (!USE_MOCK) {
      return apiRequest<OrderRecord>(API_ENDPOINTS.ORDERS.CANCEL(orderId), {
        method: 'PATCH',
      });
    }
    await delay(150);
    const currentUser = getStoredAuthUser();
    const target = mockAdminStore.getAllOrders().find((o) => o.orderId === orderId);
    if (!target) throw new Error('Không tìm thấy đơn hàng cần hủy.');
    if (
      currentUser &&
      ((target.customerId && target.customerId !== currentUser.id) ||
        (!target.customerId &&
          target.customerEmail.toLowerCase() !== currentUser.email.toLowerCase()))
    ) {
      throw new Error('Bạn không có quyền hủy đơn hàng này.');
    }
    if (!['PENDING_PAYMENT', 'PAID', 'PROCESSING'].includes(target.status)) {
      throw new Error('Đơn hàng hiện tại không thể tự hủy.');
    }
    if (['SHIPPING', 'DELIVERED', 'DELIVERY_FAILED'].includes(target.fulfillmentStatus ?? '')) {
      throw new Error('Đơn đã chuyển sang giao hàng hoặc đã bàn giao, không thể hủy.');
    }
    if (
      target.bookings.some(
        (bk) => !['PENDING_PAYMENT', 'CONFIRMED', 'NO_SHOW', 'CANCELLED'].includes(bk.status)
      )
    ) {
      throw new Error('Đơn có lịch hẹn đã check-in hoặc đang thực hiện dịch vụ, không thể hủy toàn đơn.');
    }
    const method = target.paymentMethod ?? 'VNPAY';
    const isPaid = target.paymentStatus === 'PAID' || target.revenueRecognized || target.status === 'PAID';
    if (method !== 'VNPAY' && isPaid) {
      throw new Error('Đơn đã thu tiền mặt, không thể tự hủy.');
    }

    restoreProductStock(target.productItems);

    const paidVnpay = method === 'VNPAY' && isPaid;
    const updated: AdminOrderRecord = {
      ...target,
      status: 'CANCELLED',
      fulfillmentStatus: target.productItems.length > 0 ? 'CANCELLED' : target.fulfillmentStatus,
      refundStatus: paidVnpay ? 'PENDING' : target.refundStatus,
      paymentStatus: paidVnpay ? 'REFUND_PENDING' : 'CANCELLED',
      revenueRecognized: false,
      bookings: target.bookings.map((bk) => ({ ...bk, status: 'CANCELLED' })),
    };
    mockAdminStore.saveOrderMutation(updated);
    notificationService.pushNotification({
      userId: updated.customerId,
      category: 'ORDER',
      tone: 'warning',
      title: paidVnpay
        ? `Đã hủy đơn #${updated.orderCode} · Chờ xác nhận hoàn tiền`
        : `Đã hủy đơn #${updated.orderCode}`,
      message: paidVnpay
        ? 'Đơn hàng đã hủy, hoàn trả tồn kho / khung giờ và chuyển sang Chờ xác nhận hoàn tiền.'
        : 'Đơn hàng đã được hủy theo yêu cầu và hoàn trả khung giờ / tồn kho.',
      actionPath: ROUTES.ACCOUNT_ORDERS,
      orderCode: updated.orderCode,
    });
    return updated;
  },

  async continuePayment(orderId: string): Promise<CheckoutResponse> {
    if (!USE_MOCK) {
      return apiRequest<CheckoutResponse>(API_ENDPOINTS.ORDERS.CONTINUE_PAYMENT(orderId), {
        method: 'POST',
      });
    }
    await delay(140);
    const currentUser = getStoredAuthUser();
    const target = mockAdminStore.getAllOrders().find((o) => o.orderId === orderId);
    if (!target) throw new Error('Không tìm thấy đơn hàng.');
    if (currentUser && target.customerId && target.customerId !== currentUser.id) {
      throw new Error('Bạn không có quyền thanh toán cho đơn hàng này.');
    }
    if ((target.paymentMethod ?? 'VNPAY') !== 'VNPAY' || target.status !== 'PENDING_PAYMENT') {
      throw new Error('Đơn hàng không còn ở trạng thái Chờ thanh toán.');
    }
    if (target.expiresAt && Date.parse(target.expiresAt) <= Date.now()) {
      throw new Error('Đơn hàng đã hết thời gian giữ chỗ 5 phút. Vui lòng dùng Đặt lại để tạo đơn mới.');
    }
    return {
      orderId: target.orderId,
      orderCode: target.orderCode,
      totalAmount: target.totalAmount,
      expiresAt: target.expiresAt,
      vnpayPaymentUrl: `${ROUTES.VNPAY_RETURN}?vnp_ResponseCode=00&vnp_TxnRef=${target.orderCode}&orderId=${target.orderId}&method=VNPAY&mock=1`,
    };
  },

  async confirmRefundSimulated(orderId: string): Promise<OrderRecord> {
    if (!USE_MOCK) {
      return apiRequest<OrderRecord>(API_ENDPOINTS.ORDERS.CONFIRM_REFUND(orderId), {
        method: 'PATCH',
      });
    }
    await delay(150);
    const currentUser = getStoredAuthUser();
    const target = mockAdminStore.getAllOrders().find((o) => o.orderId === orderId);
    if (!target) throw new Error('Không tìm thấy đơn hàng.');
    if (
      currentUser?.role !== 'CUSTOMER' || target.paymentMethod !== 'VNPAY' ||
      ((target.customerId && target.customerId !== currentUser.id) ||
        (!target.customerId &&
          target.customerEmail.toLowerCase() !== currentUser.email.toLowerCase()))
    ) {
      throw new Error('Chỉ chủ đơn hàng mới được xác nhận đã nhận tiền hoàn (mô phỏng).');
    }
    if (target.refundStatus === 'REFUNDED') {
      throw new Error('Đơn hàng này đã được xác nhận hoàn tiền trước đó.');
    }
    if (!['CANCELLED', 'FAILED'].includes(target.status) || target.refundStatus !== 'PENDING') {
      throw new Error('Đơn hàng chưa ở trạng thái Chờ xác nhận hoàn tiền.');
    }

    const updated: AdminOrderRecord = {
      ...target,
      refundStatus: 'REFUNDED',
      paymentStatus: 'REFUNDED',
      revenueRecognized: false,
    };
    mockAdminStore.saveOrderMutation(updated);
    notificationService.pushNotification({
      userId: updated.customerId,
      category: 'ORDER',
      tone: 'success',
      title: `Đã xác nhận hoàn tiền đơn #${updated.orderCode}`,
      message: 'Trạng thái thanh toán của đơn hàng đã chuyển sang Đã hoàn tiền (mô phỏng Sandbox).',
      actionPath: ROUTES.ACCOUNT_ORDERS,
      orderCode: updated.orderCode,
    });
    return updated;
  },

  async checkInBooking(qrToken: string): Promise<CheckInResult> {
    if (!USE_MOCK) {
      return apiRequest(API_ENDPOINTS.BOOKINGS.CHECK_IN, {
        method: 'POST',
        body: JSON.stringify({ qrToken }),
      });
    }
    await delay(180);
    const trimmed = qrToken.trim();
    if (!trimmed.startsWith('PETCARE-QR|')) {
      return { valid: false, message: 'Mã QR không hợp lệ hoặc sai chữ ký xác thực PetCare.' };
    }
    const orders = mockAdminStore.getAllOrders();
    const target = orders.find((ord) => ord.bookings.some((bk) => bk.qrToken === trimmed));
    if (!target) {
      return {
        valid: false,
        message: 'Không tìm thấy vé lịch hẹn hợp lệ trong hệ thống PetCare.',
      };
    }

    if (target.status === 'CANCELLED' || target.status === 'FAILED') {
      return {
        valid: false,
        orderCode: target.orderCode,
        message: `Đơn #${target.orderCode} đã bị hủy hoặc thanh toán thất bại, không thể check-in.`,
      };
    }

    if (target.status === 'PENDING_PAYMENT') {
      return {
        valid: false,
        orderCode: target.orderCode,
        message: `Đơn #${target.orderCode} chưa hoàn tất thanh toán trực tuyến.`,
      };
    }

    const matchedBk = target.bookings.find((bk) => bk.qrToken === trimmed);
    if (!matchedBk) {
      return { valid: false, message: 'Không tìm thấy lịch hẹn khớp với mã QR này.' };
    }

    if (matchedBk.status !== 'CONFIRMED') {
      const reasonMap: Record<string, string> = {
        CHECKED_IN: `Vé QR đơn #${target.orderCode} đã được check-in trước đó.`,
        IN_SERVICE: `Bé ${matchedBk.petName} hiện đang trong quá trình thực hiện dịch vụ.`,
        COMPLETED: `Lịch hẹn này của bé ${matchedBk.petName} đã hoàn thành.`,
        CANCELLED: `Lịch hẹn của bé ${matchedBk.petName} đã bị hủy trước đó.`,
      };
      return {
        valid: false,
        orderCode: target.orderCode,
        message: reasonMap[matchedBk.status] ?? 'Trạng thái lịch hẹn không hợp lệ để check-in.',
      };
    }

    const todayIso = getTodayIsoDate();
    if (matchedBk.bookingDate !== todayIso) {
      return {
        valid: false,
        orderCode: target.orderCode,
        message: `Vé QR này thuộc ngày ${formatDateVi(matchedBk.bookingDate)}, không phải lịch hẹn hôm nay (${formatDateVi(todayIso)}).`,
      };
    }

    mockAdminStore.saveOrderMutation({
      ...target,
      bookings: target.bookings.map((bk) =>
        bk.bookingId === matchedBk.bookingId ? { ...bk, status: 'CHECKED_IN' as const } : bk
      ),
    });

    notificationService.pushNotification({
      userId: target.customerId,
      category: 'BOOKING',
      tone: 'info',
      title: `Đã check-in thành công cho bé ${matchedBk.petName}`,
      message: `Lễ tân ${matchedBk.branchName} đã tiếp nhận lịch ${matchedBk.serviceName} (đơn #${target.orderCode}).`,
      actionPath: ROUTES.ACCOUNT_BOOKINGS,
      orderCode: target.orderCode,
      bookingId: matchedBk.bookingId,
    });

    return {
      valid: true,
      bookingId: matchedBk.bookingId,
      orderCode: target.orderCode,
      status: 'CHECKED_IN',
      petName: matchedBk.petName,
      serviceName: matchedBk.serviceName,
      branchName: matchedBk.branchName,
      bookingDate: matchedBk.bookingDate,
      startTime: matchedBk.startTime,
      endTime: matchedBk.endTime,
      checkedInAt: new Date().toISOString(),
      message: `Check-in thành công cho đơn #${target.orderCode} — Bé ${matchedBk.petName} (${matchedBk.startTime} ngày ${formatDateVi(matchedBk.bookingDate)}).`,
    };
  },
};
