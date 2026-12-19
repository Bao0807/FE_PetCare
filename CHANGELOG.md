# Changelog — FE_PetCare

Tệp này ghi nhận toàn bộ các thay đổi được chỉnh sửa trên **Frontend (`FE_PetCare`)** để đồng bộ với Backend (`BE_PetCare`), giữ đúng các quy tắc nghiệp vụ của hệ thống và phục vụ theo dõi cho các bản cập nhật về sau.

Quy ước ghi log theo chuẩn [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Khi có thay đổi mới trong tương lai, thêm mục mới ngay dưới phần **[Unreleased]** theo nhóm: `Added`, `Changed`, `Fixed`, `Removed`, `Dependencies`.

---

## [Unreleased]

### Added
- *(Ghi các tính năng / component / route mới thêm vào FE)*

### Changed
- *(Ghi các thay đổi hành vi, giao diện, API contract hoặc store)*

### Fixed
- *(Ghi các lỗi đã sửa ở FE hoặc đồng bộ dữ liệu BE <-> FE)*

---

## [2026-12-19] Lưu giỏ hàng riêng theo từng tài khoản khi đăng xuất / đăng nhập lại

### Changed
- **`src/stores/cart.store.ts`**:
  - Bổ sung lưu trữ tách biệt theo từng người dùng (`activeUserId`, `cartsByUser: Record<string, UserCartSnapshot>`) cùng 2 action `loadUserCart(userId)` và `detachUserCart()`.
  - `clearCart()` chỉ xóa giỏ hàng của người dùng hiện tại (dùng khi hoàn tất thanh toán), tránh làm mất giỏ khi đăng xuất.
- **`src/stores/auth.store.ts`**:
  - Tự động gọi `loadUserCart(user.id)` trong `setAuth` và `detachUserCart()` trong `logout`.
- **`src/common/utils/sessionCleanup.ts`**:
  - Chuyển `performLogoutCleanup` từ `clearCart()` sang `detachUserCart()`: khi đăng xuất giỏ hàng hiển thị về `0` (cách ly hoàn toàn giữa khách vãng lai & các tài khoản khác nhau), nhưng khi đăng nhập lại đúng tài khoản cũ giỏ hàng sẽ được khôi phục nguyên vẹn.
- **`src/app/Providers.tsx`**:
  - Đồng bộ trạng thái giỏ hàng theo `userId`/`accessToken` khi tải lại trang (`F5`), đảm bảo khách vãng lai luôn có giỏ trống và người dùng đăng nhập luôn gắn đúng giỏ của mình.

---

## [2026-12-16 — Test & Fix Pass] Sửa lỗi phát hiện trong quá trình kiểm thử tự động E2E

### Changed
- **`src/common/constants/apiEndpoints.ts`**:
  - Bổ sung `NOTIFICATIONS.CLEAR_READ` (`/notifications/read`) để đồng bộ thao tác xóa thông báo đã đọc xuống Backend.
- **`src/common/constants/orderStatus.ts`**:
  - Bổ sung trạng thái `'PENDING_PAYMENT'` vào `BookingStatus`, `ALLOWED_BOOKING_TRANSITIONS` và `BOOKING_STATUS_META` (`"Chờ thanh toán"`).

### Fixed
- **`src/features/cart-checkout/CartPage.tsx`**:
  - Đồng bộ `pickupBranchId` mặc định (`'br_q1'`) sang UUID `br.id` thực tế từ Backend khi danh sách chi nhánh tải xong, tránh lệch hiển thị `<select id="cart-pickup-branch">`.
- **`src/features/account/pages/AccountBookingsPage.tsx`**:
  - Xử lý an toàn lịch hẹn ở trạng thái `'PENDING_PAYMENT'` (không crash giao diện `BOOKING_STATUS_META[bk.status]`, vẫn hiển thị trong tab `Sắp tới`, ẩn nút vé QR cho đến khi đơn được xác nhận).
- **`src/features/account/pages/AccountOrdersPage.tsx`**:
  - Loại trừ thêm trạng thái booking `'CHECKED_IN'` khỏi điều kiện `canCancel` (khớp với rule Backend chặn tự hủy đơn đã check-in với `409 Conflict`).
- **`src/services/auth.service.ts`**:
  - Gỡ bỏ `try/catch` nuốt lỗi cục bộ ở `updateProfile`, `getMyPets`, `upsertPet`, `deletePet` khi `VITE_USE_MOCK=false`, giúp FE hiển thị đúng thông báo lỗi từ Backend (ví dụ chặn xóa thú cưng đã có lịch hẹn `409`).
- **`src/services/notification.service.ts`**:
  - Gỡ fallback nuốt lỗi khi `VITE_USE_MOCK=false` ở `getMyNotifications`, `markAsRead`, `markAllAsRead` và nối `clearReadNotifications()` gọi `DELETE /api/notifications/read` để lưu thay đổi bền vững trên Database.
- **`src/features/admin-portal/pages/AdminVouchersPage.tsx`**:
  - Chuẩn hóa `expiresAt` về định dạng `YYYY-MM-DD` (`v.expiresAt.slice(0, 10)`) khi mở modal chỉnh sửa voucher để khớp `<input type="date">`.

---

## [2026-12-16] Đồng bộ hóa với `BE_PetCare` & Khôi phục quy tắc bắt buộc đăng nhập

- **Base commit**: `bd8c244` (nhánh `feat/admin-dashboard`)
- **Mục tiêu**: Khôi phục luồng bắt buộc đăng nhập cho khách vãng lai khi thêm giỏ hàng / đặt lịch / vào trang giỏ hàng & thanh toán, sửa lookup ID/Code khi kết nối dữ liệu UUID từ Spring Boot Backend, và đồng bộ hiển thị đánh giá đã mua hàng.

### Added
- **`src/features/account/components/RequireCustomerAuth.tsx`** *(file mới)*:
  - Tạo route guard kiểm tra `accessToken` và `user` trong `useAuthStore`.
  - Nếu chưa đăng nhập, tự động điều hướng về `/dang-nhap?redirect=<pathname + search>` kèm `replace` để giữ nguyên trang đích sau khi đăng nhập.

### Changed
- **`src/app/router.tsx`**:
  - Bọc `ROUTES.CART` (`/gio-hang`) và `ROUTES.CHECKOUT` (`/thanh-toan`) bằng `<RequireCustomerAuth>` để khách vãng lai không thể truy cập trực tiếp giỏ hàng hoặc trang thanh toán khi chưa đăng nhập.
- **`src/common/types/catalog.types.ts`**:
  - Bổ sung trường tùy chọn `verifiedPurchase?: boolean` vào interface `ReviewItem` để khớp với JSON trả về từ Backend (`CatalogDtos.ReviewItemDto`).

### Fixed
- **`src/common/components/shared/ProductCard.tsx`**:
  - Kiểm tra `accessToken` và `user` từ `useAuthStore.getState()` trong `handleAdd`. Nếu là khách vãng lai bấm *"Thêm vào giỏ"*, hiển thị toast nhắc đăng nhập và chuyển ngay sang `/dang-nhap?redirect=...`, không cho thêm vào giỏ hàng cục bộ.
- **`src/features/catalog/ProductDetailPage.tsx`**:
  - Kiểm tra trạng thái đăng nhập trong `handleAdd` trước khi thêm sản phẩm ở trang chi tiết; tự chuyển hướng sang `/dang-nhap?redirect=...` nếu chưa đăng nhập.
- **`src/features/booking/hooks/useBookingFlow.ts`**:
  - Sửa logic đối chiếu chi nhánh & dịch vụ mặc định (hoặc tham số URL) từ `b.id === branchId` sang khớp **cả `id` (UUID từ Backend) lẫn `code` (`br_q1`, `srv_spa_basic`, ...)** — khắc phục lỗi fallback sai về chi nhánh đầu tiên theo bảng chữ cái (`PetCare Cầu Giấy`) khi mở `/dat-lich`.
  - Bổ sung kiểm tra đăng nhập trong `handleConfirmBooking`: khách vãng lai bấm xác nhận đặt lịch sẽ nhận thông báo và chuyển ngay sang `/dang-nhap?redirect=...`.
- **`src/features/catalog/components/ProductExtraSections.tsx`**:
  - Thay nhãn tĩnh `'Khách hàng PetCare'` thành kiểm tra theo dữ liệu thật từ Backend: `r.verifiedPurchase ? 'Đã mua tại PetCare' : 'Khách hàng PetCare'`.

### Dependencies
- Cài đặt các gói được thêm từ nhánh `feat/admin-dashboard` (`npm install`): đồng bộ `gsap`, `lenis`, `recharts` vào `node_modules`.

### Verification (tại thời điểm 2026-12-16)
- `npm run build` (`tsc -b && vite build && npm run generate:sitemap`): **PASS** (exit code `0`, sinh 65 URLs tại `dist/sitemap.xml`).
- `BE_PetCare` đồng bộ tương ứng qua Flyway `V3__sync_webp_and_portal_features.sql` (chuyển ảnh `.jpg` sang `.webp`, thêm Account Portal CRUD, `GET /api/vouchers`, `PAY_AT_STORE`, `PATCH /api/orders/{id}/cancel`, `?sig=` cho `invoice.pdf`, Notifications và Admin BI/CRUD): `mvn clean test` **18/18 PASS**.
