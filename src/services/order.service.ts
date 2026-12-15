import { API_ENDPOINTS, ROUTES } from '@common/constants';
import type {
  AdminOrderRecord,
  CheckoutPayload,
  CheckoutResponse,
  OrderRecord,
  VoucherRule,
  VoucherValidationResult,
} from '@common/types';
import { apiRequest, USE_MOCK } from '@lib/apiClient';
import { mockAdminStore } from '@mocks/adminStore.mock';

const delay = (ms = 200) => new Promise((r) => setTimeout(r, ms));

export const orderService = {
  async getAvailableVouchers(): Promise<VoucherRule[]> {
    if (!USE_MOCK) {
      return apiRequest<VoucherRule[]>(API_ENDPOINTS.ORDERS.VOUCHERS);
    }
    await delay(80);
    return mockAdminStore.getVouchers().filter((v) => v.active);
  },

  async validateVoucher(code: string, subtotal: number): Promise<VoucherValidationResult> {
    const normalized = code.trim().toUpperCase();
    if (!USE_MOCK) {
      return apiRequest<VoucherValidationResult>(API_ENDPOINTS.ORDERS.VALIDATE_VOUCHER, {
        method: 'POST',
        body: JSON.stringify({ code: normalized, subtotal }),
      });
    }

    await delay(150);
    const rule = mockAdminStore.getVouchers().find((v) => v.code === normalized && v.active);
    if (!rule) {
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

    const discountAmount = rule.flatDiscount
      ? rule.flatDiscount
      : Math.min(
          Math.round((subtotal * (rule.discountPercent ?? 0)) / 100),
          rule.maxDiscount ?? Number.MAX_SAFE_INTEGER
        );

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
    const orderId = `ord_${Date.now()}`;
    const orderCode = `PC${String(Date.now()).slice(-6)}`;

    const allProducts = mockAdminStore.getProducts();
    const allServices = mockAdminStore.getServices();
    const allBranches = mockAdminStore.getBranches();

    const productItems = payload.productItems.map((item) => {
      const product = allProducts.find((p) => p.id === item.productId);
      return {
        productId: item.productId,
        name: product?.name ?? 'Sản phẩm PetCare',
        quantity: item.quantity,
        unitPrice: product?.price ?? 0,
      };
    });

    const bookings = payload.bookingItems.map((b, idx) => {
      const service = allServices.find((s) => s.id === b.serviceId);
      const branch = allBranches.find((br) => br.id === b.branchId);
      return {
        bookingId: `bk_${Date.now()}_${idx + 1}`,
        serviceName: service?.name ?? 'Dịch vụ PetCare',
        branchName: branch?.name ?? 'PetCare Quận 1',
        bookingDate: b.bookingDate,
        startTime: b.startTime,
        endTime: b.endTime,
        petName: b.petInfo.petName,
        status: 'CONFIRMED' as const,
        qrToken: `PETCARE-QR|${orderCode}|${b.branchId}|${b.bookingDate}|${b.startTime}`,
      };
    });

    const prodSum = productItems.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
    const bookSum = payload.bookingItems.reduce((s, b) => {
      const srv = allServices.find((x) => x.id === b.serviceId);
      return s + (srv?.price ?? 0);
    }, 0);
    const subtotal = prodSum + bookSum;
    const crossSell = prodSum > 0 && bookSum > 0 ? Math.round(prodSum * 0.1) : 0;
    const voucherRes = payload.voucherCode
      ? await orderService.validateVoucher(payload.voucherCode, subtotal)
      : null;
    const discountAmount = crossSell + (voucherRes?.valid ? voucherRes.discountAmount : 0);
    const shippingFee =
      prodSum > 0 && payload.deliveryMethod === 'HOME_DELIVERY' && prodSum < 499000 ? 25000 : 0;
    const totalAmount = Math.max(0, subtotal - discountAmount + shippingFee);

    const paymentMethod = payload.paymentMethod ?? 'VNPAY';
    const firstBookingBranch = payload.bookingItems[0]
      ? allBranches.find((br) => br.id === payload.bookingItems[0].branchId)
      : undefined;

    const record: AdminOrderRecord = {
      orderId,
      orderCode,
      createdAt: new Date().toISOString(),
      status: paymentMethod === 'PAY_AT_STORE' ? 'PROCESSING' : 'PAID',
      subtotal,
      discountAmount,
      shippingFee,
      totalAmount,
      deliveryMethod: payload.deliveryMethod,
      paymentMethod,
      voucherCode: payload.voucherCode,
      utmSource: payload.attribution.utmSource,
      refCode: payload.attribution.refCode,
      productItems,
      bookings,
      customerName: payload.customerName,
      customerEmail: payload.customerEmail,
      customerPhone: payload.customerPhone,
      branchId: firstBookingBranch?.id ?? 'br_q1',
      branchName: firstBookingBranch?.name ?? 'PetCare Quận 1 — Nguyễn Thị Minh Khai',
    };

    mockAdminStore.saveCustomerOrders([record, ...mockAdminStore.getCustomerOrders()]);

    if (payload.productItems.length > 0) {
      const nextProducts = allProducts.map((p) => {
        const bought = payload.productItems.find((item) => item.productId === p.id);
        return bought ? { ...p, stock: Math.max(0, p.stock - bought.quantity) } : p;
      });
      mockAdminStore.saveProducts(nextProducts);
    }

    return {
      orderId,
      orderCode,
      totalAmount,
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
    const method = params.get('method');

    const orders = mockAdminStore.getCustomerOrders();
    const matched = orders.find((o) => o.orderId === orderId || o.orderCode === txnRef) ?? orders[0] ?? null;

    if (code === '00' && matched) {
      return {
        success: true,
        order: matched,
        message:
          method === 'PAY_AT_STORE'
            ? 'Đặt lịch & xác nhận đơn thành công! Bạn sẽ thanh toán trực tiếp tại chi nhánh hoặc khi nhận hàng. Email kèm mã QR check-in đã được gửi đến bạn.'
            : 'Email xác nhận kèm mã QR check-in đã được gửi đến bạn.',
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
    return mockAdminStore.getCustomerOrders();
  },

  async checkInBooking(qrToken: string): Promise<{ valid: boolean; message: string; orderCode?: string }> {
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
    const parts = trimmed.split('|');
    const orders = mockAdminStore.getAllOrders();
    const target = orders.find((ord) => ord.bookings.some((bk) => bk.qrToken === trimmed));
    if (target) {
      mockAdminStore.saveOrderMutation({
        ...target,
        bookings: target.bookings.map((bk) =>
          bk.qrToken === trimmed ? { ...bk, status: 'CHECKED_IN' as const } : bk
        ),
      });
    }
    return {
      valid: true,
      orderCode: parts[1],
      message: `Check-in thành công cho đơn ${parts[1]} (Khung giờ ${parts[4] ?? ''} ngày ${parts[3] ?? ''}).`,
    };
  },
};
