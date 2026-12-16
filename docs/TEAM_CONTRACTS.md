# Giao ước Phối hợp Nhóm — PetCare O2O (SV1 · SV2 · SV3)

Tài liệu này khóa chuẩn tích hợp giữa **SV2 (Frontend React + Vite)**, **SV1 (Backend Spring Boot + Neon PostgreSQL)** và **SV3 (Data & Interactive Analytics Dashboard)** để cả 3 làm việc song song và ghép hệ thống mượt mà.

---

## 1. Contract API giữa SV2 (FE) ↔ SV1 (Spring Boot BE)

Base URL cấu hình ở FE qua `VITE_API_BASE_URL` (ví dụ `https://petcare-api.onrender.com/api`).  
Header xác thực: `Authorization: Bearer <accessToken>`.

| Nhóm | Method & Endpoint | Request / Query | Response chính |
| :--- | :--- | :--- | :--- |
| **Auth** | `POST /auth/login` | `{ email, password }` | `{ accessToken, user: { id, fullName, email, phone, role, referralCode } }` |
| **Auth** | `POST /auth/register` | `{ fullName, email, phone, password }` | `{ accessToken, user }` |
| **Catalog** | `GET /products` | `?search=&category=&petType=&sortBy=&page=&pageSize=` | `{ items: Product[], total, page, pageSize, totalPages }` |
| **Catalog** | `GET /products/{slug}` | — | `Product` (bắt buộc có `slug`, `ratingAvg`, `reviewCount`) |
| **Catalog** | `GET /services`, `/services/{slug}`, `/combos` | — | `PetService[]` / `PetService` / `ComboPackage[]` |
| **Branches** | `GET /branches`, `GET /branches/{slug}` | — | `Branch[]` (bắt buộc có `lat`, `lng`, `slug`, `openHours`) |
| **Time-slot** | `GET /branches/{id}/slots` | `?serviceId=&date=YYYY-MM-DD` | `TimeSlot[]` (`slotId, startTime, endTime, capacity, bookedCount, available`) |
| **Voucher** | `GET /vouchers` | — | `VoucherRule[]` (danh sách mã đang kích hoạt) |
| **Voucher** | `POST /vouchers/validate` | `{ code, subtotal }` | `{ valid, code, discountAmount, description, message }` |
| **Checkout** | `POST /orders/checkout` | `CheckoutPayload` (gồm `productItems`, `bookingItems`, `voucherCode`, `attribution`) | `{ orderId, orderCode, totalAmount, vnpayPaymentUrl }` |
| **VNPay** | `GET /payments/vnpay/return?...` | Toàn bộ query params VNPay redirect về FE | `{ success, order: OrderRecord, message }` |
| **Orders** | `GET /orders/me` | — | `OrderRecord[]` (kèm `bookings[].qrToken` có chữ ký BE) |
| **Check-in** | `POST /bookings/check-in` | `{ qrToken }` | `{ valid, message, orderCode }` |
| **Affiliate** | `GET /affiliate/summary` | — | `AffiliateSummary` (`referralCode`, `totalClicks`, `validClicks`, `suspiciousClicks`, `convertedOrders`, `estimatedCommission`) |
| **Tracking** | `POST /events/batch` | `{ events: TrackingEventPayload[] }` | `202 Accepted` |

### 1.2 Contract API Quản trị Admin & BI Analytics (yêu cầu JWT role `ADMIN`)

| Nhóm | Method & Endpoint | Request / Query | Response chính |
| :--- | :--- | :--- | :--- |
| **BI Overview** | `GET /admin/analytics/overview` | `?range=30d\|90d\|180d\|all&branchId=&utmSource=&month=` | `AdminAnalyticsOverview` (KPIs, monthlyTrend, heatmap, crossSell, clv, utm, safety) |
| **Orders** | `GET /admin/orders` | `?search=&status=&paymentMethod=&branchId=` | `AdminOrderRecord[]` |
| **Order Status** | `PATCH /admin/orders/{orderId}/status` | `{ status: OrderStatus }` | `AdminOrderRecord` |
| **Booking Status** | `PATCH /admin/bookings/{bookingId}/status` | `{ orderId, status: BookingStatus }` | `AdminOrderRecord` |
| **Products CRUD** | `POST /admin/products`, `PUT/PATCH/DELETE /admin/products/{id}` | `ProductUpsertPayload` / `{ stockDelta }` / `{ toggleFlashSale }` | `Product` / `204 No Content` |
| **Services CRUD** | `POST /admin/services`, `PUT/DELETE /admin/services/{id}` | `ServiceUpsertPayload` (kèm `branchIds[]`) | `PetService` / `204 No Content` |
| **Vouchers CRUD** | `GET/POST /admin/vouchers`, `PUT/PATCH/DELETE /admin/vouchers/{code}` | `VoucherRule` / `{ toggleActive }` | `VoucherRule[]` / `VoucherRule` |

### 1.3 Contract API Trung tâm Tài khoản Khách hàng & Hồ sơ Thú cưng (Mở rộng — FE có fallback cục bộ)

Các endpoint dưới đây phục vụ Trung tâm Tài khoản (`/tai-khoan`, `/tai-khoan/thong-bao`, `/tai-khoan/thu-cung`, `/tai-khoan/don-hang`, `/tai-khoan/lich-hen`). Khi `VITE_USE_MOCK=false`, nếu SV1 chưa kịp triển khai endpoint nào thì FE tự động fallback lưu tạm trên trình duyệt mà không gây lỗi crash UI:

| Nhóm | Method & Endpoint | Request / Query | Response chính |
| :--- | :--- | :--- | :--- |
| **Profile** | `PUT /auth/me` | `{ fullName, phone, defaultAddress?, notifyVaccineEmail?, notifyPromoEmail? }` | `UserProfile` |
| **Security** | `PUT /auth/password` | `{ currentPassword, newPassword }` | `{ updated: true }` |
| **Pets** | `GET /pets` | — | `PetProfile[]` (`id, name, petType, breed, weightKg, lastVaccineDate, notes`) |
| **Pets** | `POST /pets`, `PUT /pets/{id}`, `DELETE /pets/{id}` | `PetUpsertPayload` | `PetProfile` / `204 No Content` |
| **Notifications** | `GET /notifications` | — (lọc theo JWT user đang đăng nhập) | `CustomerNotification[]` (`BOOKING` / `ORDER` / `VACCINE`) |
| **Notifications** | `PATCH /notifications/{id}/read`, `PATCH /notifications/read-all` | — | `204 No Content` |
| **Orders** | `PATCH /orders/{orderId}/cancel` | — (chỉ áp dụng đơn `PENDING_PAYMENT` / `PROCESSING`) | `OrderRecord` |

> Chi tiết TypeScript DTO chuẩn nằm tại `src/common/types/` (gồm `auth.types.ts`, `notification.types.ts` và `admin.types.ts`) trong repo Frontend.

---

## 2. Contract Event Tracking & UTM (SV2 ↔ SV1 ↔ SV3)

**Bắt buộc:** Cả log thực tế FE gửi lên `POST /api/events/batch` VÀ bộ **dữ liệu lịch sử mô phỏng 3–6 tháng** của SV3/SV1 phải dùng chung đúng tên trường & bộ giá trị dưới đây:

```json
{
  "events": [
    {
      "eventId": "evt_uuid",
      "eventName": "add_to_cart",
      "timestamp": "2026-12-08T09:15:00.000Z",
      "sessionId": "sess_uuid",
      "userId": "usr_42",
      "pagePath": "/dich-vu/spa-tam-ve-sinh-toan-dien-cho-meo",
      "entityType": "SERVICE",
      "entityId": "srv_spa_basic",
      "orderId": null,
      "value": 220000,
      "utmSource": "facebook",
      "utmMedium": "cpc",
      "utmCampaign": "combo_spa_thang_12",
      "refCode": "PET_MINH99",
      "deviceType": "mobile",
      "metadata": { "branchId": "br_q1", "isCrossSell": true }
    }
  ]
}
```

* **`eventName` chuẩn hóa:** `page_view`, `product_view`, `service_view`, `branch_locate`, `select_timeslot`, `click_cross_sell`, `add_to_cart`, `apply_voucher`, `begin_checkout`, `purchase`, `affiliate_click`.
* **`utmSource` chuẩn hóa:** `direct`, `google_seo`, `facebook`, `tiktok`, `email`, `affiliate`.
* **`deviceType` chuẩn hóa:** `mobile`, `tablet`, `desktop`.
* **Chống click ảo (Giám sát an toàn vận hành):** SV1 lưu thêm IP/User-Agent và đánh cờ `is_suspicious = true` nếu cùng IP/session bắn quá ngưỡng click lặp trong 1 phút.
* **Cross-sell & CLV:** Đơn hàng có đồng thời `productItems.length > 0` và `bookingItems.length > 0` được tính là đơn **Cross-sell**; đơn hàng có lưu `utmSource` và `refCode` giúp SV3 tính doanh thu theo kênh & hoa hồng Affiliate.

---

## 3. Contract 3 Email Templates bàn giao cho SV1 (`Spring Mail` + Gmail SMTP)

File HTML Responsive đã có sẵn trong `src/email-templates/`:
1. `booking-order-confirmed.html` — Trigger ngay sau VNPay IPN xác nhận `PAID`. Biến: `{{customerName}}`, `{{orderCode}}`, `{{totalAmount}}`, `{{serviceName}}`, `{{petName}}`, `{{branchName}}`, `{{branchAddress}}`, `{{bookingTime}}`, `{{bookingDate}}`, `{{qrCodeImageUrl}}`, `{{qrToken}}`, `{{invoicePdfUrl}}`.
2. `abandoned-cart-reminder.html` — Cron Job chạy định kỳ cho đơn/giỏ bỏ quên. Biến: `{{customerName}}`, `{{itemCount}}`, `{{cartTotal}}`, `{{voucherCode}}`, `{{voucherDescription}}`, `{{resumeCartUtmUrl}}` (gắn `?utm_source=email&utm_medium=automation&utm_campaign=abandoned_cart`).
3. `vaccine-spa-reminder.html` — Cron Job nhắc lịch tiêm phòng/tái khám Spa. Biến: `{{customerName}}`, `{{reminderType}}`, `{{petName}}`, `{{lastBranchName}}`, `{{recommendedServiceName}}`, `{{dueDate}}`, `{{rebookUtmUrl}}` (gắn `?utm_source=email&utm_medium=retention&utm_campaign=pet_care_reminder`).

---

## 4. Checklist Deploy Cross-Domain (Vercel ↔ Render/Railway)
- [ ] SV1 bật CORS cho `http://localhost:5173` và domain production Vercel của SV2.
- [ ] SV1 cấu hình `vnp_ReturnUrl = https://<fe-domain>/payment/vnpay-return` và `vnp_IpnUrl = https://<be-domain>/api/payments/vnpay/ipn`.
- [ ] SV2 chuyển `VITE_USE_MOCK=false`, điền `VITE_API_BASE_URL`, `VITE_GOOGLE_MAPS_API_KEY` (đã giới hạn HTTP Referrer) và `VITE_DASHBOARD_URL` (link Dashboard SV3).
