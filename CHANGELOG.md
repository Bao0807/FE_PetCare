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

## [2026-12-24] Luồng đánh giá xác thực mua hàng từ Đơn hàng (Đánh giá / Xem / Sửa / Xóa)

### Added
- **`src/features/account/components/OrderItemReviewModal.tsx`**:
  - Modal cho phép khách hàng gửi đánh giá mới (`POST /api/reviews`), xem lại đánh giá đã gửi, chỉnh sửa (`PUT /api/reviews/{id}`) và xóa (`DELETE /api/reviews/{id}`) trực tiếp từ từng sản phẩm/dịch vụ trong đơn hàng đã thanh toán/hoàn tất.

### Changed
- **`src/features/catalog/components/ReviewsSection.tsx`**:
  - Vô hiệu hóa ô nhập đánh giá trực tiếp trên trang chi tiết sản phẩm & dịch vụ; hiển thị thông báo hướng dẫn khách đã mua hàng vào trang **Đơn hàng của tôi** để đánh giá và quản lý nhận xét.
- **`src/features/account/pages/AccountOrdersPage.tsx`**:
  - Tải danh sách đánh giá của người dùng (`GET /api/reviews/me`); gắn nút **Đánh giá** cạnh từng sản phẩm & lịch hẹn trong đơn `PAID`/`COMPLETED`, tự chuyển thành **Xem đánh giá** (kèm Sửa/Xóa) sau khi đã đánh giá.
- **`src/common/constants/apiEndpoints.ts`**, **`src/common/types/catalog.types.ts`**, **`src/services/catalog.service.ts`**, **`src/common/constants/storageKeys.ts`**:
  - Bổ sung API `GET /reviews/me`, `PUT /reviews/{id}`, `DELETE /reviews/{id}` và truyền `orderId` khi tạo đánh giá.

---

## [2026-12-24] Khắc phục toàn bộ 9 lỗi từ Báo cáo kiểm thử (PC-01 → PC-09)

### Added
- **`src/common/utils/vietnameseSearch.ts`**:
  - Tiện ích tìm kiếm tiếng Việt không dấu (`normalizeVietnameseText`, `matchesVietnameseQuery`, hỗ trợ `đ/Đ → d`) dùng cho bộ lọc sản phẩm ở chế độ mock và trang quản trị kho.

### Changed
- **`src/common/utils/formatDate.ts`**, **`src/common/constants/storageKeys.ts`**, **`src/common/types/booking.types.ts`**:
  - Thêm helper định dạng thời lượng dịch vụ (`formatServiceDuration`, `isOvernightService`, `parseBranchClosingTime`, `addMinutesToTime`, `slotFitsBeforeClosing`), mốc kết thúc Flash Sale cố định theo khung 6 giờ giờ VN (`getNextFlashSaleDeadlineIso`), và key `STORAGE_KEYS.BOOKING_DRAFT`.
- **`src/features/booking/hooks/useBookingFlow.ts`**, **`src/features/booking/BookingPage.tsx`**, **`src/features/booking/components/TimeSlotGrid.tsx`**:
  - **PC-01:** Phân tách rõ **khung giờ tiếp nhận (check-in)** với **thời lượng dịch vụ dự kiến** (hiển thị `24 giờ / đêm (1 ngày)` cho Khách sạn và giờ dự kiến hoàn tất cho dịch vụ Spa/Thú y); tự khóa các khung giờ không đủ thời lượng trước giờ đóng cửa chi nhánh.
  - **PC-02:** Lưu bản nháp đặt lịch vào `sessionStorage` để tự khôi phục ngày, khung giờ, dịch vụ, tên thú cưng và ghi chú khi quay lại từ màn hình đăng nhập; hiển thị thông báo rõ cho phiên khách.
  - **PC-03:** Tự đồng bộ loài thú cưng (`CAT`/`DOG`) theo dịch vụ chuyên biệt khi người dùng chưa chỉnh tay hoặc chưa chọn hồ sơ thú cưng.
  - **PC-04:** Hiển thị toast cảnh báo + banner nêu rõ việc đổi dịch vụ đã bỏ ưu đãi Combo (chuyển sang giảm 10% mua kèm) kèm tạm tính mới và nút **Khôi phục gói Combo**.
  - **PC-09:** Bổ sung `aria-pressed`, `role="group"` và `aria-label` mô tả đầy đủ cho nút chọn ngày, khung giờ và thú cưng đã lưu.
- **`src/features/home/HomePage.tsx`**:
  - **PC-05:** Đếm ngược Flash Sale theo mốc cố định khung 6 giờ giờ VN (`getNextFlashSaleDeadlineIso`) thay vì reset về `05:59:59` sau mỗi lần tải lại trang.
- **`src/features/catalog/components/ReviewsSection.tsx`**:
  - **PC-07:** Ghi rõ sự khác biệt giữa điểm & lượt đánh giá tổng hợp tại hệ thống chi nhánh với số bình luận công khai trực tuyến để tránh mâu thuẫn khi chưa có bình luận online.
- **`src/common/constants/journal.ts`**:
  - **PC-08:** Thay liên kết 404 bằng bài viết dinh dưỡng đang hoạt động của Royal Canin Việt Nam (`https://www.royalcanin.com/vn/tailored-nutrition`).
- **`src/common/components/shared/ServiceCard.tsx`**, **`src/features/catalog/ServiceDetailPage.tsx`**, **`src/features/home/components/FeaturedServicesTrack.tsx`**:
  - Hiển thị đồng nhất thời lượng dịch vụ lưu trú `24 giờ / đêm` thay vì `1440 phút`.

---

## [2026-12-23] Upload ảnh trực tiếp lên Cloudflare R2 bằng Presigned PUT URL & R2 Public Domain

### Added
- **`src/common/utils/imageUrl.ts`**:
  - Thêm `resolveImageUrl`, `resolveAbsoluteImageUrl`, `isR2ObjectKey` ghép `VITE_R2_PUBLIC_URL` với R2 Object Key trả về từ Backend (`products/...`, `services/...`), đồng thời giữ tương thích ngược 100% với ảnh `/images/*.webp` và URL tuyệt đối.
- **`src/services/media.service.ts`**:
  - Gọi `POST /api/admin/media/presign` gửi metadata file (`fileName`, `contentType`, `fileSize`, `folder`), nhận `presignedUrl` + `objectKey`, sau đó upload nhị phân trực tiếp lên Cloudflare R2 qua `XMLHttpRequest` (`PUT`) kèm thanh tiến trình 0%–100%.
- **`src/features/admin-portal/components/R2ImageUploader.tsx`**:
  - Component kéo thả / chọn ảnh từ máy tính upload trực tiếp lên Cloudflare R2, xem trước ảnh tức thì, hiển thị badge `R2 Object Key` và giữ lựa chọn ảnh studio có sẵn làm fallback.

### Changed
- **`.env.example`**, **`.env`**, **`src/vite-env.d.ts`**:
  - Bổ sung biến môi trường `VITE_R2_PUBLIC_URL` cho Public Domain của Cloudflare R2.
- **`src/common/constants/apiEndpoints.ts`**, **`src/common/types/catalog.types.ts`**, **`src/common/types/admin.types.ts`**:
  - Bổ sung `ADMIN.MEDIA_PRESIGN`, `ADMIN.MEDIA_CONFIG` và trường `imageObjectKey` trong `Product`, `PetService`, `ProductUpsertPayload`, `ServiceUpsertPayload`.
- **`src/features/admin-portal/pages/AdminProductsPage.tsx`**, **`src/features/admin-portal/pages/AdminServicesPage.tsx`**:
  - Tích hợp `R2ImageUploader`, gửi `imageObjectKey` về Backend để xác minh (`HeadObject`) và lưu Object Key vào database.
- **Toàn bộ storefront & SEO (`ProductCard`, `ServiceCard`, `ProductDetailPage`, `ServiceDetailPage`, `CartPage`, `BookingPage`, `BranchDetailPage`, `CampaignLandingPage`, `CuratedCommerceSection`, `FeaturedServicesTrack`, `SeoHead`, `JsonLd`)**:
  - Áp dụng `resolveImageUrl` / `resolveAbsoluteImageUrl` để ghép `VITE_R2_PUBLIC_URL` + Object Key thành Public Image URL khi hiển thị ảnh và xuất thẻ `og:image` / Schema.org JSON-LD.

---

## [2026-12-21] Đồng bộ giá Combo, API Đánh giá/Bản tin, Hồ sơ/Thông báo/Giỏ hàng, Bản đồ & Dọn dẹp

### Added
- **`src/features/catalog/components/ReviewsSection.tsx`**:
  - Component xem và gửi đánh giá thực tế (`GET/POST /api/reviews`) dùng chung cho cả trang chi tiết Sản phẩm và Dịch vụ (`ServiceDetailPage`), chỉ hiển thị đánh giá thật khi `USE_MOCK=false` (loại bỏ hoàn toàn đánh giá mẫu `SAMPLE_REVIEWS` ở chế độ API thật).
- **`src/common/utils/authStorage.ts`**:
  - Gom helper đọc thông tin người dùng từ `localStorage` (`getStoredAuthUser`) dùng chung cho `tracker.ts`, `auth.service.ts`, `notification.service.ts`, `order.service.ts`.

### Changed
- **`src/common/constants/apiEndpoints.ts`**, **`src/services/catalog.service.ts`**, **`src/services/notification.service.ts`**, **`src/common/components/layout/Footer.tsx`**:
  - Bổ sung endpoint `ADMIN.EVENTS` (`/admin/events`), `CATALOG.REVIEWS` (`/reviews`), `NEWSLETTER.SUBSCRIBE` (`/newsletter/subscribe`).
  - Kết nối form đăng ký nhận tin ở Footer với `POST /api/newsletter/subscribe` thay vì chỉ hiện toast giả cục bộ.
- **`src/features/admin-portal/pages/AdminMarketingPage.tsx`** & **`src/services/admin.service.ts`**:
  - Loại bỏ việc đọc/xóa trực tiếp `localStorage` mock (`STORAGE_KEYS.MOCK_EVENTS`); chuyển sang gọi `GET/DELETE /admin/events` qua React Query.
- **`src/app/Providers.tsx`**, **`src/services/auth.service.ts`**, **`src/features/account/pages/AccountProfilePage.tsx`**:
  - Đồng bộ hồ sơ người dùng mới nhất từ `GET /api/auth/me` khi khởi chạy ứng dụng; bổ sung 2 công tắc tùy chọn nhận email (`notifyVaccineEmail`, `notifyPromoEmail`) trong trang Hồ sơ.
- **`src/common/components/layout/Header.tsx`** & **`src/features/account/pages/AccountNotificationsPage.tsx`**:
  - Tự động làm mới danh sách thông báo (`staleTime: 15s`, `refetchInterval: 60s`).
- **`src/stores/cart.store.ts`** & **`src/features/cart-checkout/CartPage.tsx`**:
  - Bỏ mặc định cứng `pickupBranchId: 'br_q1'`; mở rộng `syncCartWithCatalog` đồng bộ cả giá & thông tin dịch vụ bên cạnh sản phẩm.
- **`scripts/generate-sitemap.mjs`**, **`src/common/utils/haversine.ts`**, **`src/features/branches/StoreLocatorPage.tsx`**, **`src/features/branches/BranchDetailPage.tsx`**:
  - `generate-sitemap.mjs` tự đọc `.env`, ưu tiên lấy slug thật từ Backend API (fallback về mocks nếu BE chưa chạy) và đồng bộ `Sitemap:` trong `dist/robots.txt`.
  - Chuẩn hóa URL nhúng Google Maps bằng tọa độ `lat,lng`, bỏ hardcode `selectedId = 'br_q1'` ở `StoreLocatorPage`, và nhúng bản đồ trực tiếp trên `BranchDetailPage`.
- **`src/common/utils/sessionCleanup.ts`**:
  - Xóa thêm cache `['admin-tracking-events']` khi đăng xuất.

### Fixed
- **`src/common/utils/discount.ts`**, **`src/features/cart-checkout/CartPage.tsx`**, **`src/features/cart-checkout/CheckoutPage.tsx`**:
  - Gỡ fallback mặc định sang `MOCK_COMBOS` trong `calculateCartTotals`, fetch danh sách Combo thật từ `catalogService.getCombos()` tại cả `CartPage` và `CheckoutPage`.
  - Bổ sung helper `getPurchasableStock(product)` giới hạn số lượng thêm vào giỏ theo `min(stock, flashSaleLimit - flashSaleSold)` tại `ProductCard`, `ProductDetailPage`, `CartPage`, `useBookingFlow`, `AccountOrdersPage` và `cart.store.ts`.
- **`src/features/admin-portal/pages/AdminProductsPage.tsx`**, **`src/features/admin-portal/pages/AdminServicesPage.tsx`**, **`src/features/admin-portal/pages/AdminVouchersPage.tsx`**:
  - Bổ sung trường `flashSaleLimit` khi sửa sản phẩm Flash Sale và `reminderCycleDays` khi sửa dịch vụ (tránh xóa nhầm chu kỳ nhắc lịch); bổ sung `onError` toast khi xóa/bật-tắt voucher gặp `409 Conflict`.
- **`src/features/booking/hooks/useBookingFlow.ts`** & **`src/features/booking/components/TimeSlotGrid.tsx`**:
  - Khắc phục race condition tự tick sản phẩm Combo khi `crossSellProducts` tải chậm hơn `branches`/`combos`; hiển thị chính xác nhãn `"Đã qua giờ"` từ cờ `isPast`.
- **`src/app/Providers.tsx`**, **`src/features/account/pages/AccountOrdersPage.tsx`**, **`src/features/account/pages/AccountBookingsPage.tsx`**, **`src/lib/apiClient.ts`**:
  - Gắn `user?.id` vào query key `['my-orders', user?.id]` và tự xóa cache React Query khi đổi tài khoản trực tiếp không qua Đăng xuất.
  - Sửa `apiClient.ts` không bắn nhầm toast `"Phiên đăng nhập đã hết hạn"` khi gõ sai mật khẩu (`401`) ở `/auth/login`.
- **Dọn dẹp (`src/mocks/combos.mock.ts`, `src/services/affiliate.service.ts`, `src/vite-env.d.ts`, `.env.example`)**:
  - Loại bỏ interface trùng `MockVoucherRule`, nhánh điều kiện dư trong `affiliate.service.ts` và biến env không sử dụng `VITE_GA4_MEASUREMENT_ID`.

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
